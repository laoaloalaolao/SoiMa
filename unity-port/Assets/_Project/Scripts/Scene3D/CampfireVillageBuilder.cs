using System;
using UnityEngine;

namespace MaSoi3D.Scene3D
{
    public class CampfireVillageBuilder : MonoBehaviour
    {
        private const int CampfireStoneCount = 12;
        private const int FlameConeCount = 3;
        private const int PineTreeCount = 36;
        private const int CabinCount = 4;
        private const int StarCount = 240;
        private const int DeterministicSeed = 20260501;

        [Header("Atmosphere Transition")]
        [SerializeField] private float transitionSpeed = 2.2f;
        [SerializeField] private bool startInNightMode;

        // Core references
        private Transform _villageRoot;
        private Light _directionalLight;
        private Light _campfireLight;
        private Transform _moonTransform;
        private Renderer _moonRenderer;
        private ParticleSystem _emberParticles;
        private ParticleSystem _starParticles;

        // Animated flame cones
        private readonly Transform[] _flameCones = new Transform[FlameConeCount];
        private readonly Vector3[] _flameBaseScales = new Vector3[FlameConeCount];
        private readonly Vector3[] _flameBasePositions = new Vector3[FlameConeCount];
        private readonly float[] _flameSeeds = new float[FlameConeCount];

        // Star field cache
        private ParticleSystem.Particle[] _starBuffer;
        private float[] _starBaseSizes;
        private float[] _starPhases;
        private Color[] _starBaseColors;
        private bool _starsCleared;

        // Shared shaders & procedural assets tracked for cleanup
        private Shader _litShader;
        private Material _cabinWindowMat;
        private Material _moonMat;
        private Material _starMat;
        private Material _emberMat;
        private Texture2D _softParticleTexture;
        private Mesh _coneMesh;
        private Mesh _flameConeMesh;
        private Mesh _diskMesh;
        private Mesh _roofMesh;
        private Material[] _createdMaterials = Array.Empty<Material>();
        private int _createdMaterialCount;

        // Day / Night state
        private bool _targetNightMode;
        private float _nightBlend;

        // Day (warm twilight) preset
        private static readonly Color DayLightColor = new Color(1.0f, 0.72f, 0.48f);
        private const float DayLightIntensity = 1.25f;
        private static readonly Quaternion DayLightRotation = Quaternion.Euler(26f, -38f, 0f);
        private static readonly Color DayAmbientColor = new Color(0.27f, 0.21f, 0.24f);
        private static readonly Color DayFogColor = new Color(0.24f, 0.19f, 0.25f);
        private const float DayFogDensity = 0.011f;
        private const float DayCampfireIntensity = 2.6f;

        // Night (blue-moonlit foggy) preset
        private static readonly Color NightLightColor = new Color(0.36f, 0.50f, 0.84f);
        private const float NightLightIntensity = 0.42f;
        private static readonly Quaternion NightLightRotation = Quaternion.Euler(44f, 142f, 0f);
        private static readonly Color NightAmbientColor = new Color(0.06f, 0.09f, 0.17f);
        private static readonly Color NightFogColor = new Color(0.04f, 0.07f, 0.14f);
        private const float NightFogDensity = 0.028f;
        private const float NightCampfireIntensity = 5.2f;

        // Moon & window colors
        private static readonly Vector3 MoonDayPosition = new Vector3(-28f, -6f, 48f);
        private static readonly Vector3 MoonNightPosition = new Vector3(-28f, 26f, 48f);
        private static readonly Color MoonEmissionColor = new Color(0.85f, 0.92f, 1.0f) * 1.9f;
        private static readonly Color CabinWindowDayBase = new Color(0.16f, 0.18f, 0.22f);
        private static readonly Color CabinWindowNightBase = new Color(1.0f, 0.76f, 0.36f);
        private static readonly Color CabinWindowDayEmission = new Color(0.12f, 0.08f, 0.04f);
        private static readonly Color CabinWindowNightEmission = new Color(1.0f, 0.66f, 0.24f) * 2.4f;

        private void Awake()
        {
            _createdMaterials = new Material[32];
            _litShader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");

            _coneMesh = CreateConeMesh(7, 1f, 1f);
            _flameConeMesh = CreateConeMesh(6, 0.5f, 1f);
            _diskMesh = CreateDiskMesh(32, 1f);
            _roofMesh = CreatePitchedRoofMesh(1f, 1f, 1f);
            _softParticleTexture = CreateSoftCircleTexture(32);

            _villageRoot = new GameObject("CampfireVillageRoot").transform;
            _villageRoot.SetParent(transform, false);
            _villageRoot.position = Vector3.zero;
            _villageRoot.rotation = Quaternion.identity;

            var rng = new System.Random(DeterministicSeed);

            EnsureDirectionalLight();
            BuildGround();
            BuildCampfire(rng);
            Vector3[] cabinCenters = BuildCabins();
            BuildPineTrees(rng, cabinCenters);
            BuildMoon();
            BuildStarField(rng);

            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Flat;
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.ExponentialSquared;

            _targetNightMode = startInNightMode;
            _nightBlend = _targetNightMode ? 1f : 0f;
            ApplyAtmosphere(_nightBlend, 0f);
        }

        private void Update()
        {
            float target = _targetNightMode ? 1f : 0f;
            float blendFactor = 1f - Mathf.Exp(-Mathf.Max(0.1f, transitionSpeed) * Time.deltaTime);
            _nightBlend = Mathf.Lerp(_nightBlend, target, blendFactor);
            if (Mathf.Abs(_nightBlend - target) < 0.0005f)
            {
                _nightBlend = target;
            }

            float time = Time.time;
            AnimateFlames(time);
            ApplyAtmosphere(_nightBlend, time);
        }

        private void OnDestroy()
        {
            for (int i = 0; i < _createdMaterialCount; i++)
            {
                if (_createdMaterials[i] != null)
                {
                    Destroy(_createdMaterials[i]);
                }
            }

            if (_coneMesh != null) Destroy(_coneMesh);
            if (_flameConeMesh != null) Destroy(_flameConeMesh);
            if (_diskMesh != null) Destroy(_diskMesh);
            if (_roofMesh != null) Destroy(_roofMesh);
            if (_softParticleTexture != null) Destroy(_softParticleTexture);
        }

        public void SetNightMode(bool isNight)
        {
            _targetNightMode = isNight;
        }

        public static (Vector3 position, Quaternion rotation) ComputeSeatTransform(int seatIndex, int totalPlayers)
        {
            int total = Mathf.Max(1, totalPlayers);
            float radius = Mathf.Clamp(3.6f + total * 0.24f, 4.6f, 8.4f);
            float angle = (seatIndex / (float)total) * Mathf.PI * 2f;
            Vector3 pos = new Vector3(Mathf.Sin(angle) * radius, 0f, Mathf.Cos(angle) * radius);
            Quaternion rot = Quaternion.LookRotation(new Vector3(-pos.x, 0f, -pos.z).normalized, Vector3.up);
            return (pos, rot);
        }

        private void EnsureDirectionalLight()
        {
            Light[] lights = FindObjectsByType<Light>(FindObjectsSortMode.None);
            for (int i = 0; i < lights.Length; i++)
            {
                if (lights[i] != null && lights[i].type == LightType.Directional)
                {
                    _directionalLight = lights[i];
                    break;
                }
            }

            if (_directionalLight == null)
            {
                var lightGo = new GameObject("VillageDirectionalLight");
                lightGo.transform.SetParent(_villageRoot, false);
                _directionalLight = lightGo.AddComponent<Light>();
                _directionalLight.type = LightType.Directional;
                _directionalLight.shadows = LightShadows.Soft;
            }
        }

        private void BuildGround()
        {
            var groundRoot = new GameObject("Ground").transform;
            groundRoot.SetParent(_villageRoot, false);

            Material mossMat = CreateLitMaterial("MossGroundMat", new Color(0.11f, 0.16f, 0.10f), 0.08f);
            GameObject mossPlane = GameObject.CreatePrimitive(PrimitiveType.Plane);
            mossPlane.name = "MossyGroundPlane";
            mossPlane.transform.SetParent(groundRoot, false);
            mossPlane.transform.position = Vector3.zero;
            mossPlane.transform.localScale = new Vector3(12f, 1f, 12f);
            AssignMaterial(mossPlane, mossMat);

            Material dirtMat = CreateLitMaterial("DirtClearingMat", new Color(0.24f, 0.18f, 0.13f), 0.05f);
            GameObject clearing = CreateMeshObject("DirtClearing", _diskMesh, dirtMat, groundRoot);
            clearing.transform.position = new Vector3(0f, 0.015f, 0f);
            clearing.transform.localScale = new Vector3(9.8f, 1f, 9.8f);

            Material ashMat = CreateLitMaterial("CampfireAshMat", new Color(0.11f, 0.10f, 0.10f), 0.04f);
            GameObject ashPatch = CreateMeshObject("CampfireAshPatch", _diskMesh, ashMat, groundRoot);
            ashPatch.transform.position = new Vector3(0f, 0.025f, 0f);
            ashPatch.transform.localScale = new Vector3(1.25f, 1f, 1.25f);
        }

        private void BuildCampfire(System.Random rng)
        {
            var campfireRoot = new GameObject("Campfire").transform;
            campfireRoot.SetParent(_villageRoot, false);

            // 12 ring campfire stones
            Material stoneMatA = CreateLitMaterial("CampfireStoneA", new Color(0.32f, 0.31f, 0.30f), 0.10f);
            Material stoneMatB = CreateLitMaterial("CampfireStoneB", new Color(0.24f, 0.24f, 0.25f), 0.12f);

            for (int i = 0; i < CampfireStoneCount; i++)
            {
                float angle = (i / (float)CampfireStoneCount) * Mathf.PI * 2f + NextRange(rng, -0.08f, 0.08f);
                float radius = 0.96f + NextRange(rng, -0.06f, 0.06f);
                GameObject stone = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                stone.name = "CampfireStone_" + i;
                stone.transform.SetParent(campfireRoot, false);
                stone.transform.position = new Vector3(Mathf.Sin(angle) * radius, 0.11f, Mathf.Cos(angle) * radius);
                stone.transform.rotation = Quaternion.Euler(
                    NextRange(rng, -12f, 12f),
                    angle * Mathf.Rad2Deg + NextRange(rng, -25f, 25f),
                    NextRange(rng, -12f, 12f));
                stone.transform.localScale = new Vector3(
                    NextRange(rng, 0.30f, 0.42f),
                    NextRange(rng, 0.20f, 0.28f),
                    NextRange(rng, 0.28f, 0.38f));
                StripCollider(stone);
                AssignMaterial(stone, (i % 2 == 0) ? stoneMatA : stoneMatB);
            }

            // Crossed firewood logs
            Material barkMat = CreateLitMaterial("FirewoodLogMat", new Color(0.23f, 0.14f, 0.08f), 0.06f);
            Material charMat = CreateLitMaterial("FirewoodCharMat", new Color(0.14f, 0.09f, 0.07f), 0.05f);
            const int logCount = 6;
            for (int i = 0; i < logCount; i++)
            {
                float angle = (i / (float)logCount) * Mathf.PI * 2f + 0.25f;
                GameObject log = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                log.name = "FirewoodLog_" + i;
                log.transform.SetParent(campfireRoot, false);
                log.transform.position = new Vector3(Mathf.Sin(angle) * 0.20f, 0.15f + (i % 2) * 0.05f, Mathf.Cos(angle) * 0.20f);
                log.transform.rotation = Quaternion.Euler(70f + NextRange(rng, -6f, 6f), angle * Mathf.Rad2Deg, NextRange(rng, -10f, 10f));
                log.transform.localScale = new Vector3(0.12f, 0.52f, 0.12f);
                StripCollider(log);
                AssignMaterial(log, (i % 2 == 0) ? barkMat : charMat);
            }

            // 3 animated flickering flame cones
            Color[] flameColors =
            {
                new Color(1.0f, 0.32f, 0.06f),
                new Color(1.0f, 0.56f, 0.10f),
                new Color(1.0f, 0.88f, 0.34f)
            };
            Color[] flameEmissions =
            {
                new Color(1.0f, 0.30f, 0.05f) * 2.2f,
                new Color(1.0f, 0.58f, 0.12f) * 2.8f,
                new Color(1.0f, 0.90f, 0.42f) * 3.4f
            };
            Vector3[] flameOffsets =
            {
                new Vector3(-0.07f, 0.16f, 0.04f),
                new Vector3(0.08f, 0.18f, -0.05f),
                new Vector3(0.0f, 0.22f, 0.0f)
            };
            Vector3[] flameScales =
            {
                new Vector3(0.62f, 0.92f, 0.62f),
                new Vector3(0.50f, 1.12f, 0.50f),
                new Vector3(0.32f, 0.82f, 0.32f)
            };

            for (int i = 0; i < FlameConeCount; i++)
            {
                Material flameMat = CreateLitMaterial("FlameConeMat_" + i, flameColors[i], 0.0f, flameEmissions[i]);
                GameObject flame = CreateMeshObject("FlameCone_" + i, _flameConeMesh, flameMat, campfireRoot);
                flame.transform.localPosition = flameOffsets[i];
                flame.transform.localScale = flameScales[i];
                flame.transform.localRotation = Quaternion.Euler(0f, i * 47f, 0f);

                _flameCones[i] = flame.transform;
                _flameBasePositions[i] = flameOffsets[i];
                _flameBaseScales[i] = flameScales[i];
                _flameSeeds[i] = 11.7f + i * 23.3f;
            }

            // Warm flickering PointLight
            var lightGo = new GameObject("CampfirePointLight");
            lightGo.transform.SetParent(campfireRoot, false);
            lightGo.transform.localPosition = new Vector3(0f, 1.15f, 0f);
            _campfireLight = lightGo.AddComponent<Light>();
            _campfireLight.type = LightType.Point;
            _campfireLight.color = new Color(1.0f, 0.56f, 0.22f);
            _campfireLight.range = 19f;
            _campfireLight.intensity = DayCampfireIntensity;
            _campfireLight.shadows = LightShadows.Soft;

            // Rising ember ParticleSystem
            BuildEmberParticles(campfireRoot);
        }

        private void BuildEmberParticles(Transform parent)
        {
            var emberGo = new GameObject("CampfireEmbers");
            emberGo.transform.SetParent(parent, false);
            emberGo.transform.localPosition = new Vector3(0f, 0.35f, 0f);

            _emberParticles = emberGo.AddComponent<ParticleSystem>();
            var main = _emberParticles.main;
            main.loop = true;
            main.playOnAwake = true;
            main.duration = 4f;
            main.startLifetime = new ParticleSystem.MinMaxCurve(1.6f, 3.2f);
            main.startSpeed = new ParticleSystem.MinMaxCurve(0.65f, 1.45f);
            main.startSize = new ParticleSystem.MinMaxCurve(0.05f, 0.12f);
            main.startColor = new ParticleSystem.MinMaxGradient(
                new Color(1.0f, 0.42f, 0.08f, 1f),
                new Color(1.0f, 0.86f, 0.34f, 1f));
            main.gravityModifier = -0.06f;
            main.maxParticles = 80;
            main.simulationSpace = ParticleSystemSimulationSpace.World;

            var emission = _emberParticles.emission;
            emission.enabled = true;
            emission.rateOverTime = 16f;

            var shape = _emberParticles.shape;
            shape.enabled = true;
            shape.shapeType = ParticleSystemShapeType.Cone;
            shape.radius = 0.28f;
            shape.angle = 16f;
            shape.rotation = new Vector3(-90f, 0f, 0f);

            var colorOverLifetime = _emberParticles.colorOverLifetime;
            colorOverLifetime.enabled = true;
            var grad = new Gradient();
            grad.SetKeys(
                new[]
                {
                    new GradientColorKey(new Color(1.0f, 0.85f, 0.35f), 0f),
                    new GradientColorKey(new Color(1.0f, 0.40f, 0.08f), 0.6f),
                    new GradientColorKey(new Color(0.55f, 0.12f, 0.04f), 1f)
                },
                new[]
                {
                    new GradientAlphaKey(0f, 0f),
                    new GradientAlphaKey(1f, 0.15f),
                    new GradientAlphaKey(0.8f, 0.7f),
                    new GradientAlphaKey(0f, 1f)
                });
            colorOverLifetime.color = new ParticleSystem.MinMaxGradient(grad);

            var sizeOverLifetime = _emberParticles.sizeOverLifetime;
            sizeOverLifetime.enabled = true;
            sizeOverLifetime.size = new ParticleSystem.MinMaxCurve(1f, AnimationCurve.Linear(0f, 1f, 1f, 0.15f));

            var noise = _emberParticles.noise;
            noise.enabled = true;
            noise.strength = 0.35f;
            noise.frequency = 0.8f;

            _emberMat = CreateParticleMaterial("EmberParticleMat", Color.white, true);
            var psRenderer = emberGo.GetComponent<ParticleSystemRenderer>();
            psRenderer.renderMode = ParticleSystemRenderMode.Billboard;
            psRenderer.sharedMaterial = _emberMat;
            psRenderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            psRenderer.receiveShadows = false;
        }

        private Vector3[] BuildCabins()
        {
            var cabinsRoot = new GameObject("Cabins").transform;
            cabinsRoot.SetParent(_villageRoot, false);

            Material wallMat = CreateLitMaterial("CabinWoodWallMat", new Color(0.30f, 0.20f, 0.13f), 0.08f);
            Material trimMat = CreateLitMaterial("CabinTimberTrimMat", new Color(0.19f, 0.12f, 0.08f), 0.08f);
            Material roofMat = CreateLitMaterial("CabinRoofMat", new Color(0.22f, 0.15f, 0.14f), 0.10f);
            Material foundationMat = CreateLitMaterial("CabinFoundationMat", new Color(0.26f, 0.25f, 0.26f), 0.08f);
            _cabinWindowMat = CreateLitMaterial("CabinWindowMat", CabinWindowDayBase, 0.35f, CabinWindowDayEmission);

            float[] anglesDeg = { 34f, 124f, 214f, 306f };
            float[] radii = { 15.2f, 16.0f, 15.6f, 14.8f };
            float[] scaleFactors = { 1.0f, 1.08f, 0.96f, 1.04f };
            Vector3[] centers = new Vector3[CabinCount];

            for (int i = 0; i < CabinCount; i++)
            {
                float rad = anglesDeg[i] * Mathf.Deg2Rad;
                Vector3 pos = new Vector3(Mathf.Sin(rad) * radii[i], 0f, Mathf.Cos(rad) * radii[i]);
                centers[i] = pos;

                var cabin = new GameObject("WoodenCabin_" + i).transform;
                cabin.SetParent(cabinsRoot, false);
                cabin.position = pos;
                Vector3 toCenter = new Vector3(-pos.x, 0f, -pos.z).normalized;
                cabin.rotation = Quaternion.LookRotation(toCenter, Vector3.up);
                cabin.localScale = Vector3.one * scaleFactors[i];

                // Stone foundation
                CreateBoxPart("Foundation", cabin, new Vector3(0f, 0.15f, 0f), new Vector3(4.1f, 0.30f, 3.3f), foundationMat);

                // Main wooden walls
                CreateBoxPart("Walls", cabin, new Vector3(0f, 1.35f, 0f), new Vector3(3.8f, 2.2f, 3.0f), wallMat);

                // Corner posts
                float px = 1.88f;
                float pz = 1.48f;
                CreateBoxPart("PostFL", cabin, new Vector3(-px, 1.35f, pz), new Vector3(0.22f, 2.24f, 0.22f), trimMat);
                CreateBoxPart("PostFR", cabin, new Vector3(px, 1.35f, pz), new Vector3(0.22f, 2.24f, 0.22f), trimMat);
                CreateBoxPart("PostBL", cabin, new Vector3(-px, 1.35f, -pz), new Vector3(0.22f, 2.24f, 0.22f), trimMat);
                CreateBoxPart("PostBR", cabin, new Vector3(px, 1.35f, -pz), new Vector3(0.22f, 2.24f, 0.22f), trimMat);

                // Pitched roof
                GameObject roof = CreateMeshObject("Roof", _roofMesh, roofMat, cabin);
                roof.transform.localPosition = new Vector3(0f, 2.40f, 0f);
                roof.transform.localScale = new Vector3(4.35f, 1.55f, 3.55f);

                // Chimney
                CreateBoxPart("Chimney", cabin, new Vector3(1.15f, 3.25f, -0.55f), new Vector3(0.48f, 1.35f, 0.48f), foundationMat);

                // Front door facing campfire (+Z)
                CreateBoxPart("Door", cabin, new Vector3(0f, 1.05f, 1.51f), new Vector3(0.88f, 1.55f, 0.08f), trimMat);

                // Glowing night windows (2 front, 1 left, 1 right)
                CreateBoxPart("WindowFrontL", cabin, new Vector3(-1.12f, 1.48f, 1.51f), new Vector3(0.68f, 0.64f, 0.08f), _cabinWindowMat);
                CreateBoxPart("WindowFrontR", cabin, new Vector3(1.12f, 1.48f, 1.51f), new Vector3(0.68f, 0.64f, 0.08f), _cabinWindowMat);
                CreateBoxPart("WindowSideL", cabin, new Vector3(-1.91f, 1.48f, 0.1f), new Vector3(0.08f, 0.64f, 0.72f), _cabinWindowMat);
                CreateBoxPart("WindowSideR", cabin, new Vector3(1.91f, 1.48f, 0.1f), new Vector3(0.08f, 0.64f, 0.72f), _cabinWindowMat);
            }

            return centers;
        }

        private void BuildPineTrees(System.Random rng, Vector3[] cabinCenters)
        {
            var treesRoot = new GameObject("PineTrees").transform;
            treesRoot.SetParent(_villageRoot, false);

            Material trunkMat = CreateLitMaterial("PineTrunkMat", new Color(0.24f, 0.15f, 0.09f), 0.05f);
            Material[] foliageMats =
            {
                CreateLitMaterial("PineFoliageA", new Color(0.09f, 0.21f, 0.12f), 0.06f),
                CreateLitMaterial("PineFoliageB", new Color(0.07f, 0.17f, 0.11f), 0.06f),
                CreateLitMaterial("PineFoliageC", new Color(0.11f, 0.24f, 0.13f), 0.06f)
            };

            const float minRadius = 12f;
            const float maxRadius = 24f;
            const float cabinClearanceSqr = 4.6f * 4.6f;
            const float minTreeSpacingSqr = 2.4f * 2.4f;

            Vector3[] placedPositions = new Vector3[PineTreeCount];
            int placedCount = 0;

            for (int i = 0; i < PineTreeCount; i++)
            {
                float baseAngle = (i / (float)PineTreeCount) * Mathf.PI * 2f;
                Vector3 treePos = Vector3.zero;
                bool foundSpot = false;

                for (int attempt = 0; attempt < 24; attempt++)
                {
                    float angle = baseAngle + NextRange(rng, -0.14f, 0.14f) + attempt * 0.09f;
                    float radius = NextRange(rng, minRadius, maxRadius);
                    Vector3 candidate = new Vector3(Mathf.Sin(angle) * radius, 0f, Mathf.Cos(angle) * radius);

                    bool blocked = false;
                    for (int c = 0; c < cabinCenters.Length; c++)
                    {
                        if ((candidate - cabinCenters[c]).sqrMagnitude < cabinClearanceSqr)
                        {
                            blocked = true;
                            break;
                        }
                    }

                    if (!blocked)
                    {
                        for (int p = 0; p < placedCount; p++)
                        {
                            if ((candidate - placedPositions[p]).sqrMagnitude < minTreeSpacingSqr)
                            {
                                blocked = true;
                                break;
                            }
                        }
                    }

                    if (!blocked)
                    {
                        treePos = candidate;
                        foundSpot = true;
                        break;
                    }
                }

                if (!foundSpot)
                {
                    float fallbackAngle = baseAngle + 0.05f;
                    treePos = new Vector3(Mathf.Sin(fallbackAngle) * 22.5f, 0f, Mathf.Cos(fallbackAngle) * 22.5f);
                }

                placedPositions[placedCount++] = treePos;

                var tree = new GameObject("PineTree_" + i).transform;
                tree.SetParent(treesRoot, false);
                tree.position = treePos;
                tree.rotation = Quaternion.Euler(
                    NextRange(rng, -2.5f, 2.5f),
                    NextRange(rng, 0f, 360f),
                    NextRange(rng, -2.5f, 2.5f));

                float treeScale = NextRange(rng, 0.85f, 1.45f);
                float trunkHeight = 1.6f * treeScale;
                float trunkRadius = 0.22f * treeScale;

                GameObject trunk = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                trunk.name = "Trunk";
                trunk.transform.SetParent(tree, false);
                trunk.transform.localPosition = new Vector3(0f, trunkHeight * 0.5f, 0f);
                trunk.transform.localScale = new Vector3(trunkRadius * 2f, trunkHeight * 0.5f, trunkRadius * 2f);
                StripCollider(trunk);
                AssignMaterial(trunk, trunkMat);

                Material leafMat = foliageMats[i % foliageMats.Length];

                // 3 stacked low-poly cone tiers
                float[] tierHeights = { 2.35f, 1.95f, 1.55f };
                float[] tierRadii = { 1.45f, 1.12f, 0.74f };
                float[] tierYOffsets = { 1.15f, 2.35f, 3.45f };

                for (int t = 0; t < 3; t++)
                {
                    GameObject tier = CreateMeshObject("FoliageTier_" + t, _coneMesh, leafMat, tree);
                    tier.transform.localPosition = new Vector3(0f, tierYOffsets[t] * treeScale, 0f);
                    tier.transform.localRotation = Quaternion.Euler(0f, t * 28f, 0f);
                    tier.transform.localScale = new Vector3(
                        tierRadii[t] * treeScale,
                        tierHeights[t] * treeScale,
                        tierRadii[t] * treeScale);
                }
            }
        }

        private void BuildMoon()
        {
            _moonMat = CreateLitMaterial("MoonMat", new Color(0.86f, 0.92f, 1.0f), 0.0f, MoonEmissionColor);
            GameObject moon = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            moon.name = "MoonSphere";
            moon.transform.SetParent(_villageRoot, false);
            moon.transform.position = MoonDayPosition;
            moon.transform.localScale = Vector3.one * 5.8f;
            StripCollider(moon);
            AssignMaterial(moon, _moonMat);

            _moonTransform = moon.transform;
            _moonRenderer = moon.GetComponent<Renderer>();
            if (_moonRenderer != null)
            {
                _moonRenderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
                _moonRenderer.receiveShadows = false;
            }
        }

        private void BuildStarField(System.Random rng)
        {
            var starsGo = new GameObject("StarField");
            starsGo.transform.SetParent(_villageRoot, false);
            starsGo.transform.position = Vector3.zero;

            _starParticles = starsGo.AddComponent<ParticleSystem>();
            var main = _starParticles.main;
            main.playOnAwake = false;
            main.loop = false;
            main.maxParticles = StarCount;
            main.startLifetime = 100000f;
            main.startSpeed = 0f;
            main.simulationSpace = ParticleSystemSimulationSpace.Local;

            var emission = _starParticles.emission;
            emission.enabled = false;

            _starMat = CreateParticleMaterial("StarFieldMat", Color.white, true);
            var psRenderer = starsGo.GetComponent<ParticleSystemRenderer>();
            psRenderer.renderMode = ParticleSystemRenderMode.Billboard;
            psRenderer.sharedMaterial = _starMat;
            psRenderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            psRenderer.receiveShadows = false;

            _starBuffer = new ParticleSystem.Particle[StarCount];
            _starBaseSizes = new float[StarCount];
            _starPhases = new float[StarCount];
            _starBaseColors = new Color[StarCount];

            for (int i = 0; i < StarCount; i++)
            {
                float azimuth = NextRange(rng, 0f, Mathf.PI * 2f);
                float elevation = NextRange(rng, 0.22f, 1.46f);
                float distance = NextRange(rng, 48f, 66f);

                float cosElev = Mathf.Cos(elevation);
                Vector3 pos = new Vector3(
                    Mathf.Sin(azimuth) * cosElev * distance,
                    Mathf.Sin(elevation) * distance,
                    Mathf.Cos(azimuth) * cosElev * distance);

                float tint = NextRange(rng, 0f, 1f);
                Color baseCol = Color.Lerp(new Color(0.76f, 0.86f, 1.0f), new Color(1.0f, 0.96f, 0.86f), tint);
                float baseSize = NextRange(rng, 0.22f, 0.56f);

                _starBaseSizes[i] = baseSize;
                _starPhases[i] = NextRange(rng, 0f, Mathf.PI * 2f);
                _starBaseColors[i] = baseCol;

                var p = new ParticleSystem.Particle
                {
                    position = pos,
                    velocity = Vector3.zero,
                    startLifetime = 100000f,
                    remainingLifetime = 100000f,
                    startSize = 0f,
                    startColor = new Color32(255, 255, 255, 0)
                };
                _starBuffer[i] = p;
            }

            _starParticles.SetParticles(_starBuffer, StarCount);
            _starParticles.Pause();
            _starsCleared = true;
        }

        private void AnimateFlames(float time)
        {
            for (int i = 0; i < FlameConeCount; i++)
            {
                Transform flame = _flameCones[i];
                if (flame == null) continue;

                float seed = _flameSeeds[i];
                float n1 = Mathf.PerlinNoise(seed, time * 7.2f);
                float n2 = Mathf.PerlinNoise(seed + 5.1f, time * 5.4f);
                float n3 = Mathf.PerlinNoise(seed + 13.7f, time * 8.6f);

                float scaleY = _flameBaseScales[i].y * (0.76f + n1 * 0.52f);
                float scaleXZ = _flameBaseScales[i].x * (0.86f + n2 * 0.28f);
                flame.localScale = new Vector3(scaleXZ, scaleY, scaleXZ);

                float swayX = (n2 - 0.5f) * 14f;
                float swayZ = (n3 - 0.5f) * 14f;
                flame.localRotation = Quaternion.Euler(swayX, i * 47f + time * 18f, swayZ);

                Vector3 basePos = _flameBasePositions[i];
                flame.localPosition = new Vector3(
                    basePos.x + (n2 - 0.5f) * 0.04f,
                    basePos.y,
                    basePos.z + (n3 - 0.5f) * 0.04f);
            }
        }

        private void ApplyAtmosphere(float nightBlend, float time)
        {
            // Directional light
            if (_directionalLight != null)
            {
                _directionalLight.color = Color.Lerp(DayLightColor, NightLightColor, nightBlend);
                _directionalLight.intensity = Mathf.Lerp(DayLightIntensity, NightLightIntensity, nightBlend);
                _directionalLight.transform.rotation = Quaternion.Slerp(DayLightRotation, NightLightRotation, nightBlend);
            }

            // Ambient & fog
            RenderSettings.ambientLight = Color.Lerp(DayAmbientColor, NightAmbientColor, nightBlend);
            RenderSettings.fogColor = Color.Lerp(DayFogColor, NightFogColor, nightBlend);
            RenderSettings.fogDensity = Mathf.Lerp(DayFogDensity, NightFogDensity, nightBlend);

            // Campfire flickering PointLight intensity
            if (_campfireLight != null)
            {
                float baseIntensity = Mathf.Lerp(DayCampfireIntensity, NightCampfireIntensity, nightBlend);
                float flicker = (Mathf.PerlinNoise(3.14f, time * 9.5f) - 0.5f) * 0.95f
                    + Mathf.Sin(time * 21.3f) * 0.18f;
                _campfireLight.intensity = Mathf.Max(0.8f, baseIntensity + flicker);
            }

            // Cabin window emission
            if (_cabinWindowMat != null)
            {
                Color baseCol = Color.Lerp(CabinWindowDayBase, CabinWindowNightBase, nightBlend);
                Color emissiveCol = Color.Lerp(CabinWindowDayEmission, CabinWindowNightEmission, nightBlend);
                SetMaterialColor(_cabinWindowMat, baseCol);
                SetMaterialEmission(_cabinWindowMat, emissiveCol);
            }

            // Moon visibility & rise
            if (_moonTransform != null && _moonMat != null)
            {
                float moonVis = Mathf.SmoothStep(0f, 1f, Mathf.Clamp01((nightBlend - 0.15f) / 0.85f));
                _moonTransform.position = Vector3.Lerp(MoonDayPosition, MoonNightPosition, moonVis);
                _moonTransform.localScale = Vector3.one * Mathf.Lerp(2.4f, 5.8f, moonVis);
                SetMaterialColor(_moonMat, Color.Lerp(new Color(0.2f, 0.25f, 0.35f), new Color(0.88f, 0.94f, 1.0f), moonVis));
                SetMaterialEmission(_moonMat, MoonEmissionColor * moonVis);
                if (_moonRenderer != null)
                {
                    _moonRenderer.enabled = moonVis > 0.01f;
                }
            }

            // Star field visibility & twinkle
            UpdateStarField(nightBlend, time);
        }

        private void UpdateStarField(float nightBlend, float time)
        {
            if (_starParticles == null || _starBuffer == null) return;

            float starVis = Mathf.SmoothStep(0f, 1f, Mathf.Clamp01((nightBlend - 0.2f) / 0.8f));
            if (starVis <= 0.005f)
            {
                if (!_starsCleared)
                {
                    for (int i = 0; i < StarCount; i++)
                    {
                        _starBuffer[i].startSize = 0f;
                        _starBuffer[i].startColor = new Color32(255, 255, 255, 0);
                    }
                    _starParticles.SetParticles(_starBuffer, StarCount);
                    _starsCleared = true;
                }
                return;
            }

            _starsCleared = false;
            for (int i = 0; i < StarCount; i++)
            {
                float twinkle = 0.68f + 0.32f * Mathf.Sin(time * 2.1f + _starPhases[i]);
                float alpha = Mathf.Clamp01(starVis * twinkle);
                Color col = _starBaseColors[i];
                col.a = alpha;
                _starBuffer[i].startColor = col;
                _starBuffer[i].startSize = _starBaseSizes[i] * starVis * (0.85f + 0.15f * twinkle);
            }

            _starParticles.SetParticles(_starBuffer, StarCount);
        }

        private GameObject CreateBoxPart(string name, Transform parent, Vector3 localPos, Vector3 localScale, Material mat)
        {
            GameObject box = GameObject.CreatePrimitive(PrimitiveType.Cube);
            box.name = name;
            box.transform.SetParent(parent, false);
            box.transform.localPosition = localPos;
            box.transform.localScale = localScale;
            StripCollider(box);
            AssignMaterial(box, mat);
            return box;
        }

        private GameObject CreateMeshObject(string name, Mesh mesh, Material mat, Transform parent)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var mf = go.AddComponent<MeshFilter>();
            mf.sharedMesh = mesh;
            var mr = go.AddComponent<MeshRenderer>();
            mr.sharedMaterial = mat;
            return go;
        }

        private Material CreateLitMaterial(string name, Color color, float smoothness, Color? emission = null)
        {
            var mat = new Material(_litShader) { name = name };
            SetMaterialColor(mat, color);

            if (mat.HasProperty("_Smoothness"))
            {
                mat.SetFloat("_Smoothness", smoothness);
            }
            if (mat.HasProperty("_Glossiness"))
            {
                mat.SetFloat("_Glossiness", smoothness);
            }
            if (mat.HasProperty("_Metallic"))
            {
                mat.SetFloat("_Metallic", 0f);
            }

            if (emission.HasValue)
            {
                SetMaterialEmission(mat, emission.Value);
            }

            TrackMaterial(mat);
            return mat;
        }

        private Material CreateParticleMaterial(string name, Color color, bool additive)
        {
            Shader shader = Shader.Find("Universal Render Pipeline/Particles/Unlit")
                ?? Shader.Find("Particles/Standard Unlit")
                ?? Shader.Find("Universal Render Pipeline/Unlit")
                ?? Shader.Find("Sprites/Default")
                ?? _litShader;

            var mat = new Material(shader) { name = name };
            SetMaterialColor(mat, color);

            if (_softParticleTexture != null)
            {
                if (mat.HasProperty("_BaseMap")) mat.SetTexture("_BaseMap", _softParticleTexture);
                if (mat.HasProperty("_MainTex")) mat.SetTexture("_MainTex", _softParticleTexture);
            }

            if (mat.HasProperty("_Surface"))
            {
                mat.SetFloat("_Surface", 1f);
            }
            if (mat.HasProperty("_Blend"))
            {
                mat.SetFloat("_Blend", additive ? 2f : 0f);
            }
            if (mat.HasProperty("_SrcBlend"))
            {
                mat.SetFloat("_SrcBlend", (float)UnityEngine.Rendering.BlendMode.SrcAlpha);
            }
            if (mat.HasProperty("_DstBlend"))
            {
                mat.SetFloat("_DstBlend", (float)(additive
                    ? UnityEngine.Rendering.BlendMode.One
                    : UnityEngine.Rendering.BlendMode.OneMinusSrcAlpha));
            }
            if (mat.HasProperty("_ZWrite"))
            {
                mat.SetFloat("_ZWrite", 0f);
            }

            mat.renderQueue = (int)UnityEngine.Rendering.RenderQueue.Transparent;
            TrackMaterial(mat);
            return mat;
        }

        private void TrackMaterial(Material mat)
        {
            if (_createdMaterialCount >= _createdMaterials.Length)
            {
                Array.Resize(ref _createdMaterials, _createdMaterials.Length * 2);
            }
            _createdMaterials[_createdMaterialCount++] = mat;
        }

        private static void AssignMaterial(GameObject go, Material mat)
        {
            var renderer = go.GetComponent<Renderer>();
            if (renderer != null)
            {
                renderer.sharedMaterial = mat;
            }
        }

        private static void StripCollider(GameObject go)
        {
            var col = go.GetComponent<Collider>();
            if (col != null)
            {
                Destroy(col);
            }
        }

        private static void SetMaterialColor(Material mat, Color color)
        {
            if (mat == null) return;
            if (mat.HasProperty("_BaseColor"))
            {
                mat.SetColor("_BaseColor", color);
            }
            if (mat.HasProperty("_Color"))
            {
                mat.SetColor("_Color", color);
            }
        }

        private static void SetMaterialEmission(Material mat, Color emissionColor)
        {
            if (mat == null) return;
            if (emissionColor.maxColorComponent > 0.001f)
            {
                mat.EnableKeyword("_EMISSION");
            }
            else
            {
                mat.DisableKeyword("_EMISSION");
            }

            if (mat.HasProperty("_EmissionColor"))
            {
                mat.SetColor("_EmissionColor", emissionColor);
            }
        }

        private static float NextRange(System.Random rng, float min, float max)
        {
            return min + (float)rng.NextDouble() * (max - min);
        }

        private static Mesh CreateConeMesh(int segments, float radius, float height)
        {
            int sideVertCount = segments * 3;
            int capVertCount = segments * 3;
            Vector3[] vertices = new Vector3[sideVertCount + capVertCount];
            int[] triangles = new int[sideVertCount + capVertCount];

            Vector3 apex = new Vector3(0f, height, 0f);
            Vector3 baseCenter = Vector3.zero;

            int idx = 0;
            for (int i = 0; i < segments; i++)
            {
                float a0 = (i / (float)segments) * Mathf.PI * 2f;
                float a1 = ((i + 1) / (float)segments) * Mathf.PI * 2f;

                Vector3 v0 = new Vector3(Mathf.Sin(a0) * radius, 0f, Mathf.Cos(a0) * radius);
                Vector3 v1 = new Vector3(Mathf.Sin(a1) * radius, 0f, Mathf.Cos(a1) * radius);

                // Side face (flat-shaded)
                vertices[idx] = apex;
                vertices[idx + 1] = v0;
                vertices[idx + 2] = v1;
                triangles[idx] = idx;
                triangles[idx + 1] = idx + 1;
                triangles[idx + 2] = idx + 2;
                idx += 3;

                // Base cap
                vertices[idx] = baseCenter;
                vertices[idx + 1] = v1;
                vertices[idx + 2] = v0;
                triangles[idx] = idx;
                triangles[idx + 1] = idx + 1;
                triangles[idx + 2] = idx + 2;
                idx += 3;
            }

            var mesh = new Mesh { name = "LowPolyCone" };
            mesh.vertices = vertices;
            mesh.triangles = triangles;
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();
            return mesh;
        }

        private static Mesh CreateDiskMesh(int segments, float radius)
        {
            Vector3[] vertices = new Vector3[segments + 1];
            Vector2[] uvs = new Vector2[segments + 1];
            int[] triangles = new int[segments * 3];

            vertices[0] = Vector3.zero;
            uvs[0] = new Vector2(0.5f, 0.5f);

            for (int i = 0; i < segments; i++)
            {
                float angle = (i / (float)segments) * Mathf.PI * 2f;
                float x = Mathf.Sin(angle) * radius;
                float z = Mathf.Cos(angle) * radius;
                vertices[i + 1] = new Vector3(x, 0f, z);
                uvs[i + 1] = new Vector2(0.5f + x * 0.5f / radius, 0.5f + z * 0.5f / radius);

                int next = (i + 1) % segments + 1;
                triangles[i * 3] = 0;
                triangles[i * 3 + 1] = i + 1;
                triangles[i * 3 + 2] = next;
            }

            var mesh = new Mesh { name = "ClearingDisk" };
            mesh.vertices = vertices;
            mesh.uv = uvs;
            mesh.triangles = triangles;
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();
            return mesh;
        }

        private static Mesh CreatePitchedRoofMesh(float width, float depth, float height)
        {
            float hw = width * 0.5f;
            float hd = depth * 0.5f;

            Vector3 fl = new Vector3(-hw, 0f, hd);
            Vector3 fr = new Vector3(hw, 0f, hd);
            Vector3 bl = new Vector3(-hw, 0f, -hd);
            Vector3 br = new Vector3(hw, 0f, -hd);
            Vector3 ridgeF = new Vector3(0f, height, hd);
            Vector3 ridgeB = new Vector3(0f, height, -hd);

            Vector3[] vertices =
            {
                // Front gable
                fl, ridgeF, fr,
                // Back gable
                br, ridgeB, bl,
                // Left slope
                bl, ridgeB, ridgeF,
                bl, ridgeF, fl,
                // Right slope
                fr, ridgeF, ridgeB,
                fr, ridgeB, br,
                // Bottom
                fl, fr, br,
                fl, br, bl
            };

            int[] triangles = new int[vertices.Length];
            for (int i = 0; i < triangles.Length; i++)
            {
                triangles[i] = i;
            }

            var mesh = new Mesh { name = "PitchedRoof" };
            mesh.vertices = vertices;
            mesh.triangles = triangles;
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();
            return mesh;
        }

        private static Texture2D CreateSoftCircleTexture(int size)
        {
            var tex = new Texture2D(size, size, TextureFormat.RGBA32, false)
            {
                name = "SoftCircleParticle",
                wrapMode = TextureWrapMode.Clamp,
                filterMode = FilterMode.Bilinear
            };

            float half = (size - 1) * 0.5f;
            Color[] pixels = new Color[size * size];

            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float dx = (x - half) / half;
                    float dy = (y - half) / half;
                    float dist = Mathf.Sqrt(dx * dx + dy * dy);
                    float alpha = Mathf.Clamp01(1f - dist);
                    alpha *= alpha;
                    pixels[y * size + x] = new Color(1f, 1f, 1f, alpha);
                }
            }

            tex.SetPixels(pixels);
            tex.Apply();
            return tex;
        }
    }
}
