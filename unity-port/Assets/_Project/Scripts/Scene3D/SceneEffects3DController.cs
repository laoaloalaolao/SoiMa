using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace MaSoi3D.Scene3D
{
    public class SceneEffects3DController : MonoBehaviour
    {
        private const int TetherPointCount = 24;
        private const int HeartOrbCount = 8;
        private const int ReticleRingSegments = 40;
        private const int ReticleCrosshairCount = 4;

        [Header("Lovers Tether Settings")]
        [SerializeField] private Color loversCoreColor = new Color(1.0f, 0.32f, 0.58f, 0.95f);
        [SerializeField] private Color loversGlowColor = new Color(1.0f, 0.62f, 0.78f, 0.85f);
        [SerializeField] private float loversTetherWidth = 0.055f;
        [SerializeField] private float heartOrbSpeed = 0.28f;
        [SerializeField] private float heartOrbBaseScale = 0.13f;
        [SerializeField] private float heartOrbSpinSpeed = 135f;

        [Header("Hunter Shot Settings")]
        [SerializeField] private Color hunterAmberColor = new Color(1.0f, 0.68f, 0.14f, 1.0f);
        [SerializeField] private Color hunterRedColor = new Color(1.0f, 0.16f, 0.06f, 1.0f);
        [SerializeField] private float hunterBeamWidth = 0.11f;
        [SerializeField] private float reticleRadius = 0.58f;
        [SerializeField] private float reticleSpinSpeed = 160f;
        [SerializeField] private float reticlePulseSpeed = 7.5f;

        private bool _isInitialized;

        // Lovers tether state
        private Transform _loversRoot;
        private LineRenderer _loversTetherLine;
        private readonly List<Transform> _heartOrbs = new List<Transform>(HeartOrbCount);
        private readonly List<float> _heartOrbPhases = new List<float>(HeartOrbCount);
        private bool _loversActive;
        private Vector3 _loversStart;
        private Vector3 _loversControl;
        private Vector3 _loversEnd;
        private float _loversAnimTime;

        // Hunter shot state
        private Transform _hunterRoot;
        private LineRenderer _hunterBeamLine;
        private LineRenderer _hunterCoreLine;
        private Transform _reticleRoot;
        private LineRenderer _reticleOuterRing;
        private LineRenderer _reticleInnerRing;
        private readonly List<LineRenderer> _reticleTicks = new List<LineRenderer>(ReticleCrosshairCount);
        private bool _hunterActive;
        private float _hunterElapsed;
        private float _hunterDuration = 2.4f;
        private float _reticleSpinAngle;

        // Procedural resources tracked for cleanup
        private Mesh _heartDiamondMesh;
        private readonly List<Material> _runtimeMaterials = new List<Material>();
        private Material _loversLineMaterial;
        private Material _loversOrbMaterial;
        private Material _hunterBeamMaterial;
        private Material _hunterCoreMaterial;
        private Material _reticleMaterial;

        private static readonly int BaseColorId = Shader.PropertyToID("_BaseColor");
        private static readonly int ColorId = Shader.PropertyToID("_Color");
        private static readonly int EmissionColorId = Shader.PropertyToID("_EmissionColor");

        private void Awake()
        {
            EnsureInitialized();
            ClearAllEffects();
        }

        private void Update()
        {
            if (!_isInitialized)
            {
                return;
            }

            float dt = Time.deltaTime;
            if (dt <= 0f)
            {
                return;
            }

            if (_loversActive)
            {
                UpdateLoversAnimation(dt);
            }

            if (_hunterActive)
            {
                UpdateHunterShotAnimation(dt);
            }
        }

        private void OnDestroy()
        {
            if (_heartDiamondMesh != null)
            {
                Destroy(_heartDiamondMesh);
                _heartDiamondMesh = null;
            }

            for (int i = 0; i < _runtimeMaterials.Count; i++)
            {
                if (_runtimeMaterials[i] != null)
                {
                    Destroy(_runtimeMaterials[i]);
                }
            }

            _runtimeMaterials.Clear();
        }

        public void UpdateLoversTether(Vector3? posA, Vector3? posB)
        {
            EnsureInitialized();

            if (!posA.HasValue || !posB.HasValue)
            {
                DisableLoversTether();
                return;
            }

            Vector3 a = posA.Value;
            Vector3 b = posB.Value;

            _loversStart = a + new Vector3(0f, 1.35f, 0f);
            _loversEnd = b + new Vector3(0f, 1.35f, 0f);
            Vector3 midpoint = (a + b) * 0.5f;
            _loversControl = midpoint + new Vector3(0f, 2.45f, 0f);

            if (!_loversActive)
            {
                _loversActive = true;
                _loversAnimTime = 0f;
            }

            _loversRoot.gameObject.SetActive(true);
            _loversTetherLine.enabled = true;

            for (int i = 0; i < TetherPointCount; i++)
            {
                float t = (float)i / (TetherPointCount - 1);
                Vector3 point = EvaluateQuadraticBezier(_loversStart, _loversControl, _loversEnd, t);
                _loversTetherLine.SetPosition(i, point);
            }

            for (int i = 0; i < _heartOrbs.Count; i++)
            {
                Transform orb = _heartOrbs[i];
                if (orb != null)
                {
                    orb.gameObject.SetActive(true);
                }
            }

            UpdateHeartOrbTransforms();
        }

        public void PlayHunterShot(Vector3 hunterPos, Vector3 targetPos, float durationSec = 2.4f)
        {
            EnsureInitialized();

            Vector3 startPos = hunterPos + new Vector3(0f, 1.4f, 0f);
            Vector3 endPos = targetPos + new Vector3(0f, 1.3f, 0f);

            _hunterDuration = Mathf.Max(0.1f, durationSec);
            _hunterElapsed = 0f;
            _reticleSpinAngle = 0f;
            _hunterActive = true;

            _hunterRoot.gameObject.SetActive(true);

            _hunterBeamLine.enabled = true;
            _hunterBeamLine.SetPosition(0, startPos);
            _hunterBeamLine.SetPosition(1, endPos);

            _hunterCoreLine.enabled = true;
            _hunterCoreLine.SetPosition(0, startPos);
            _hunterCoreLine.SetPosition(1, endPos);

            _reticleRoot.gameObject.SetActive(true);
            _reticleRoot.position = endPos;

            Vector3 toHunter = startPos - endPos;
            if (toHunter.sqrMagnitude > 0.0001f)
            {
                _reticleRoot.rotation = Quaternion.LookRotation(toHunter.normalized, Vector3.up);
            }
            else
            {
                _reticleRoot.rotation = Quaternion.identity;
            }

            ApplyHunterVisuals(0f);
        }

        public void ClearAllEffects()
        {
            EnsureInitialized();
            DisableLoversTether();
            DisableHunterShot();
        }

        private void EnsureInitialized()
        {
            if (_isInitialized)
            {
                return;
            }

            _isInitialized = true;

            CreateRuntimeMaterials();
            BuildLoversEffects();
            BuildHunterEffects();
        }

        private void CreateRuntimeMaterials()
        {
            _loversLineMaterial = CreateGlowMaterial(loversCoreColor, 1.9f, true);
            _loversOrbMaterial = CreateGlowMaterial(loversGlowColor, 2.2f, false);
            _hunterBeamMaterial = CreateGlowMaterial(hunterRedColor, 2.6f, true);
            _hunterCoreMaterial = CreateGlowMaterial(hunterAmberColor, 3.2f, true);
            _reticleMaterial = CreateGlowMaterial(hunterAmberColor, 2.5f, true);
        }

        private Material CreateGlowMaterial(Color baseColor, float hdrIntensity, bool forLineRenderer)
        {
            Shader shader = null;
            if (forLineRenderer)
            {
                shader = Shader.Find("Sprites/Default");
            }

            if (shader == null)
            {
                shader = Shader.Find("Universal Render Pipeline/Particles/Unlit");
            }

            if (shader == null)
            {
                shader = Shader.Find("Universal Render Pipeline/Unlit");
            }

            if (shader == null)
            {
                shader = Shader.Find("Sprites/Default");
            }

            if (shader == null)
            {
                shader = Shader.Find("Unlit/Color");
            }

            Material mat = new Material(shader);
            mat.name = "SceneEffects3D_RuntimeMat";

            Color hdrColor = new Color(
                baseColor.r * hdrIntensity,
                baseColor.g * hdrIntensity,
                baseColor.b * hdrIntensity,
                baseColor.a);

            if (mat.HasProperty(BaseColorId))
            {
                mat.SetColor(BaseColorId, hdrColor);
            }

            if (mat.HasProperty(ColorId))
            {
                mat.SetColor(ColorId, forLineRenderer ? Color.white : hdrColor);
            }

            if (mat.HasProperty(EmissionColorId))
            {
                mat.EnableKeyword("_EMISSION");
                mat.SetColor(EmissionColorId, hdrColor);
            }

            mat.renderQueue = (int)RenderQueue.Transparent;
            _runtimeMaterials.Add(mat);
            return mat;
        }

        private void BuildLoversEffects()
        {
            GameObject rootObj = new GameObject("LoversTetherEffects");
            rootObj.transform.SetParent(transform, false);
            _loversRoot = rootObj.transform;

            GameObject lineObj = new GameObject("LoversTetherLine");
            lineObj.transform.SetParent(_loversRoot, false);
            _loversTetherLine = lineObj.AddComponent<LineRenderer>();
            ConfigureLineRenderer(_loversTetherLine, _loversLineMaterial, TetherPointCount, loversTetherWidth, true);
            _loversTetherLine.colorGradient = BuildLoversGradient(1.0f);

            _heartDiamondMesh = BuildHeartDiamondMesh();

            _heartOrbs.Clear();
            _heartOrbPhases.Clear();

            for (int i = 0; i < HeartOrbCount; i++)
            {
                GameObject orbObj = new GameObject("LoversHeartOrb_" + i);
                orbObj.transform.SetParent(_loversRoot, false);

                MeshFilter meshFilter = orbObj.AddComponent<MeshFilter>();
                meshFilter.sharedMesh = _heartDiamondMesh;

                MeshRenderer meshRenderer = orbObj.AddComponent<MeshRenderer>();
                meshRenderer.sharedMaterial = _loversOrbMaterial;
                meshRenderer.shadowCastingMode = ShadowCastingMode.Off;
                meshRenderer.receiveShadows = false;
                meshRenderer.lightProbeUsage = LightProbeUsage.Off;
                meshRenderer.reflectionProbeUsage = ReflectionProbeUsage.Off;

                _heartOrbs.Add(orbObj.transform);
                _heartOrbPhases.Add((float)i / HeartOrbCount);
            }

            _loversRoot.gameObject.SetActive(false);
        }

        private void BuildHunterEffects()
        {
            GameObject rootObj = new GameObject("HunterShotEffects");
            rootObj.transform.SetParent(transform, false);
            _hunterRoot = rootObj.transform;

            GameObject beamObj = new GameObject("HunterLaserOuter");
            beamObj.transform.SetParent(_hunterRoot, false);
            _hunterBeamLine = beamObj.AddComponent<LineRenderer>();
            ConfigureLineRenderer(_hunterBeamLine, _hunterBeamMaterial, 2, hunterBeamWidth, true);

            GameObject coreObj = new GameObject("HunterLaserCore");
            coreObj.transform.SetParent(_hunterRoot, false);
            _hunterCoreLine = coreObj.AddComponent<LineRenderer>();
            ConfigureLineRenderer(_hunterCoreLine, _hunterCoreMaterial, 2, hunterBeamWidth * 0.42f, true);

            GameObject reticleObj = new GameObject("HunterTargetReticle");
            reticleObj.transform.SetParent(_hunterRoot, false);
            _reticleRoot = reticleObj.transform;

            GameObject outerRingObj = new GameObject("ReticleOuterRing");
            outerRingObj.transform.SetParent(_reticleRoot, false);
            _reticleOuterRing = outerRingObj.AddComponent<LineRenderer>();
            ConfigureLineRenderer(_reticleOuterRing, _reticleMaterial, ReticleRingSegments, 0.045f, false);
            _reticleOuterRing.loop = true;
            PopulateCirclePoints(_reticleOuterRing, reticleRadius, ReticleRingSegments);

            GameObject innerRingObj = new GameObject("ReticleInnerRing");
            innerRingObj.transform.SetParent(_reticleRoot, false);
            _reticleInnerRing = innerRingObj.AddComponent<LineRenderer>();
            ConfigureLineRenderer(_reticleInnerRing, _reticleMaterial, ReticleRingSegments, 0.028f, false);
            _reticleInnerRing.loop = true;
            PopulateCirclePoints(_reticleInnerRing, reticleRadius * 0.62f, ReticleRingSegments);

            _reticleTicks.Clear();
            float innerTick = reticleRadius * 0.45f;
            float outerTick = reticleRadius * 1.24f;

            for (int i = 0; i < ReticleCrosshairCount; i++)
            {
                GameObject tickObj = new GameObject("ReticleTick_" + i);
                tickObj.transform.SetParent(_reticleRoot, false);
                LineRenderer tickLine = tickObj.AddComponent<LineRenderer>();
                ConfigureLineRenderer(tickLine, _reticleMaterial, 2, 0.036f, false);

                float angleRad = (i * 90f) * Mathf.Deg2Rad;
                Vector3 dir = new Vector3(Mathf.Cos(angleRad), Mathf.Sin(angleRad), 0f);
                tickLine.SetPosition(0, dir * innerTick);
                tickLine.SetPosition(1, dir * outerTick);

                _reticleTicks.Add(tickLine);
            }

            _hunterRoot.gameObject.SetActive(false);
        }

        private void UpdateLoversAnimation(float dt)
        {
            _loversAnimTime += dt;

            float pulse = 0.85f + 0.2f * Mathf.Sin(_loversAnimTime * 3.8f);
            _loversTetherLine.widthMultiplier = loversTetherWidth * pulse;
            _loversTetherLine.colorGradient = BuildLoversGradient(0.85f + 0.15f * Mathf.Sin(_loversAnimTime * 2.6f));

            UpdateHeartOrbTransforms();
        }

        private void UpdateHeartOrbTransforms()
        {
            for (int i = 0; i < _heartOrbs.Count; i++)
            {
                Transform orb = _heartOrbs[i];
                if (orb == null)
                {
                    continue;
                }

                bool reverseFlow = (i % 2) == 1;
                float rawT = Mathf.Repeat(_heartOrbPhases[i] + _loversAnimTime * heartOrbSpeed, 1f);
                float t = reverseFlow ? (1f - rawT) : rawT;

                Vector3 pos = EvaluateQuadraticBezier(_loversStart, _loversControl, _loversEnd, t);
                float bob = Mathf.Sin(_loversAnimTime * 4.2f + i * 0.9f) * 0.055f;
                pos.y += bob;
                orb.position = pos;

                float endFade = Mathf.Sin(t * Mathf.PI);
                float pulseScale = 0.86f + 0.22f * Mathf.Sin(_loversAnimTime * 5.2f + i * 1.15f);
                float finalScale = heartOrbBaseScale * pulseScale * Mathf.Clamp01(endFade * 2.2f);
                orb.localScale = new Vector3(finalScale, finalScale * 1.15f, finalScale * 0.72f);

                float yaw = _loversAnimTime * heartOrbSpinSpeed + i * 45f;
                float tilt = Mathf.Sin(_loversAnimTime * 3.0f + i) * 14f;
                orb.rotation = Quaternion.Euler(tilt, yaw, 0f);
            }
        }

        private void UpdateHunterShotAnimation(float dt)
        {
            _hunterElapsed += dt;
            float normalizedTime = Mathf.Clamp01(_hunterElapsed / _hunterDuration);

            if (normalizedTime >= 1f)
            {
                DisableHunterShot();
                return;
            }

            _reticleSpinAngle += reticleSpinSpeed * dt;
            ApplyHunterVisuals(normalizedTime);
        }

        private void ApplyHunterVisuals(float normalizedTime)
        {
            // Sharp punch-in during the first 8%, then smooth fiery fade-out.
            float fadeOut = 1f - Mathf.Pow(normalizedTime, 1.55f);
            float impactFlash = normalizedTime < 0.12f ? Mathf.Lerp(1.65f, 1.0f, normalizedTime / 0.12f) : 1.0f;
            float beamFlicker = 0.88f + 0.16f * Mathf.Sin(_hunterElapsed * 34f);

            float beamAlpha = Mathf.Clamp01(fadeOut * impactFlash);
            _hunterBeamLine.widthMultiplier = hunterBeamWidth * impactFlash * beamFlicker * Mathf.Lerp(0.2f, 1f, fadeOut);
            _hunterCoreLine.widthMultiplier = hunterBeamWidth * 0.42f * impactFlash * Mathf.Lerp(0.15f, 1f, fadeOut);

            _hunterBeamLine.colorGradient = BuildHunterBeamGradient(beamAlpha);
            _hunterCoreLine.colorGradient = BuildHunterCoreGradient(beamAlpha);

            float pulse = 1f + 0.14f * Mathf.Sin(_hunterElapsed * reticlePulseSpeed * Mathf.PI);
            float shrinkOut = Mathf.Lerp(1.12f, 0.78f, normalizedTime);
            _reticleRoot.localScale = Vector3.one * (pulse * shrinkOut);

            _reticleOuterRing.transform.localRotation = Quaternion.Euler(0f, 0f, _reticleSpinAngle);
            _reticleInnerRing.transform.localRotation = Quaternion.Euler(0f, 0f, -_reticleSpinAngle * 1.45f);

            Gradient reticleGradient = BuildReticleGradient(fadeOut);
            _reticleOuterRing.colorGradient = reticleGradient;
            _reticleInnerRing.colorGradient = reticleGradient;

            float ringWidthScale = Mathf.Lerp(0.25f, 1.0f, fadeOut);
            _reticleOuterRing.widthMultiplier = 0.045f * ringWidthScale;
            _reticleInnerRing.widthMultiplier = 0.028f * ringWidthScale;

            for (int i = 0; i < _reticleTicks.Count; i++)
            {
                LineRenderer tick = _reticleTicks[i];
                if (tick == null)
                {
                    continue;
                }

                tick.transform.localRotation = Quaternion.Euler(0f, 0f, _reticleSpinAngle * 0.75f);
                tick.colorGradient = reticleGradient;
                tick.widthMultiplier = 0.036f * ringWidthScale;
            }
        }

        private void DisableLoversTether()
        {
            _loversActive = false;

            if (_loversTetherLine != null)
            {
                _loversTetherLine.enabled = false;
            }

            for (int i = 0; i < _heartOrbs.Count; i++)
            {
                if (_heartOrbs[i] != null)
                {
                    _heartOrbs[i].gameObject.SetActive(false);
                }
            }

            if (_loversRoot != null)
            {
                _loversRoot.gameObject.SetActive(false);
            }
        }

        private void DisableHunterShot()
        {
            _hunterActive = false;
            _hunterElapsed = 0f;

            if (_hunterBeamLine != null)
            {
                _hunterBeamLine.enabled = false;
            }

            if (_hunterCoreLine != null)
            {
                _hunterCoreLine.enabled = false;
            }

            if (_reticleRoot != null)
            {
                _reticleRoot.gameObject.SetActive(false);
            }

            if (_hunterRoot != null)
            {
                _hunterRoot.gameObject.SetActive(false);
            }
        }

        private static void ConfigureLineRenderer(
            LineRenderer line,
            Material material,
            int pointCount,
            float width,
            bool useWorldSpace)
        {
            line.sharedMaterial = material;
            line.useWorldSpace = useWorldSpace;
            line.positionCount = pointCount;
            line.widthMultiplier = width;
            line.numCapVertices = 4;
            line.numCornerVertices = 4;
            line.alignment = LineAlignment.View;
            line.textureMode = LineTextureMode.Stretch;
            line.shadowCastingMode = ShadowCastingMode.Off;
            line.receiveShadows = false;
            line.lightProbeUsage = LightProbeUsage.Off;
            line.reflectionProbeUsage = ReflectionProbeUsage.Off;
        }

        private static void PopulateCirclePoints(LineRenderer line, float radius, int segments)
        {
            line.positionCount = segments;
            for (int i = 0; i < segments; i++)
            {
                float angle = ((float)i / segments) * Mathf.PI * 2f;
                line.SetPosition(i, new Vector3(Mathf.Cos(angle) * radius, Mathf.Sin(angle) * radius, 0f));
            }
        }

        private Gradient BuildLoversGradient(float alphaScale)
        {
            Gradient gradient = new Gradient();
            gradient.SetKeys(
                new GradientColorKey[]
                {
                    new GradientColorKey(loversCoreColor, 0.0f),
                    new GradientColorKey(loversGlowColor, 0.5f),
                    new GradientColorKey(loversCoreColor, 1.0f)
                },
                new GradientAlphaKey[]
                {
                    new GradientAlphaKey(0.18f * alphaScale, 0.0f),
                    new GradientAlphaKey(0.95f * alphaScale, 0.2f),
                    new GradientAlphaKey(1.00f * alphaScale, 0.5f),
                    new GradientAlphaKey(0.95f * alphaScale, 0.8f),
                    new GradientAlphaKey(0.18f * alphaScale, 1.0f)
                });
            return gradient;
        }

        private Gradient BuildHunterBeamGradient(float alpha)
        {
            Color brightAmber = new Color(1.0f, 0.78f, 0.25f, 1.0f);
            Gradient gradient = new Gradient();
            gradient.SetKeys(
                new GradientColorKey[]
                {
                    new GradientColorKey(brightAmber, 0.0f),
                    new GradientColorKey(hunterAmberColor, 0.35f),
                    new GradientColorKey(hunterRedColor, 1.0f)
                },
                new GradientAlphaKey[]
                {
                    new GradientAlphaKey(alpha, 0.0f),
                    new GradientAlphaKey(alpha, 0.85f),
                    new GradientAlphaKey(alpha * 0.85f, 1.0f)
                });
            return gradient;
        }

        private Gradient BuildHunterCoreGradient(float alpha)
        {
            Color hotCore = new Color(1.0f, 0.95f, 0.72f, 1.0f);
            Gradient gradient = new Gradient();
            gradient.SetKeys(
                new GradientColorKey[]
                {
                    new GradientColorKey(hotCore, 0.0f),
                    new GradientColorKey(hunterAmberColor, 1.0f)
                },
                new GradientAlphaKey[]
                {
                    new GradientAlphaKey(alpha, 0.0f),
                    new GradientAlphaKey(alpha * 0.9f, 1.0f)
                });
            return gradient;
        }

        private Gradient BuildReticleGradient(float alpha)
        {
            Gradient gradient = new Gradient();
            gradient.SetKeys(
                new GradientColorKey[]
                {
                    new GradientColorKey(hunterAmberColor, 0.0f),
                    new GradientColorKey(hunterRedColor, 0.5f),
                    new GradientColorKey(hunterAmberColor, 1.0f)
                },
                new GradientAlphaKey[]
                {
                    new GradientAlphaKey(alpha, 0.0f),
                    new GradientAlphaKey(alpha, 1.0f)
                });
            return gradient;
        }

        private static Vector3 EvaluateQuadraticBezier(Vector3 p0, Vector3 p1, Vector3 p2, float t)
        {
            float clampedT = Mathf.Clamp01(t);
            float oneMinusT = 1f - clampedT;
            return (oneMinusT * oneMinusT * p0) +
                   (2f * oneMinusT * clampedT * p1) +
                   (clampedT * clampedT * p2);
        }

        private static Mesh BuildHeartDiamondMesh()
        {
            // Stylized 3D faceted heart-diamond crystal mesh.
            Mesh mesh = new Mesh
            {
                name = "LoversHeartDiamondMesh"
            };

            Vector3[] vertices =
            {
                new Vector3( 0.00f,  0.42f,  0.00f), // 0: center dip
                new Vector3(-0.46f,  0.74f,  0.00f), // 1: top-left lobe
                new Vector3( 0.46f,  0.74f,  0.00f), // 2: top-right lobe
                new Vector3(-0.82f,  0.22f,  0.00f), // 3: mid-left outer
                new Vector3( 0.82f,  0.22f,  0.00f), // 4: mid-right outer
                new Vector3( 0.00f, -0.92f,  0.00f), // 5: bottom tip
                new Vector3( 0.00f,  0.12f,  0.46f), // 6: front apex
                new Vector3( 0.00f,  0.12f, -0.46f)  // 7: back apex
            };

            int[] triangles =
            {
                // Front facets
                6, 0, 1,
                6, 1, 3,
                6, 3, 5,
                6, 5, 4,
                6, 4, 2,
                6, 2, 0,

                // Back facets
                7, 1, 0,
                7, 3, 1,
                7, 5, 3,
                7, 4, 5,
                7, 2, 4,
                7, 0, 2
            };

            mesh.vertices = vertices;
            mesh.triangles = triangles;
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();
            return mesh;
        }
    }
}
