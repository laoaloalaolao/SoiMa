#nullable enable
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.UI;
using TMPro;
using MaSoi3D.Core;

namespace MaSoi3D.Scene3D
{
    /// <summary>
    /// Procedural low-poly 3D seated player avatar controller for Unity 6 (URP).
    /// Handles seated log mesh, customizable shirt and hats, ghost death state,
    /// silencer 3D seal, Vivox speaking soundwave feedback, ground highlight ring,
    /// and a camera-facing world-space metadata billboard.
    /// </summary>
    public class PlayerAvatar3DController : MonoBehaviour
    {
        private const float BillboardHeight = 2.45f;
        private const float BillboardWorldScale = 0.0055f;
        private const float BillboardTurnSpeed = 12f;
        private const float GhostFloatBaseHeight = 0.45f;
        private const float GhostBobAmplitude = 0.14f;
        private const float GhostBobSpeed = 2.2f;

        private static readonly Color DefaultShirtColor = new Color(0.24f, 0.48f, 0.82f, 1f);
        private static readonly Color SkinColor = new Color(0.95f, 0.78f, 0.65f, 1f);
        private static readonly Color PantsColor = new Color(0.18f, 0.21f, 0.28f, 1f);
        private static readonly Color BootsColor = new Color(0.14f, 0.10f, 0.08f, 1f);
        private static readonly Color BeltColor = new Color(0.24f, 0.14f, 0.08f, 1f);
        private static readonly Color BeltBuckleColor = new Color(0.92f, 0.76f, 0.24f, 1f);
        private static readonly Color WoodBarkColor = new Color(0.38f, 0.23f, 0.13f, 1f);
        private static readonly Color WoodCoreColor = new Color(0.68f, 0.50f, 0.32f, 1f);
        private static readonly Color EyeColor = new Color(0.08f, 0.08f, 0.10f, 1f);
        private static readonly Color GhostCyanColor = new Color(0.24f, 0.92f, 1.00f, 0.42f);
        private static readonly Color GhostEmissionColor = new Color(0.10f, 0.85f, 1.00f, 1.00f) * 1.35f;
        private static readonly Color TapeYellowColor = new Color(0.98f, 0.80f, 0.08f, 1f);
        private static readonly Color PadlockTealColor = new Color(0.08f, 0.72f, 0.65f, 1f);
        private static readonly Color PadlockMetalColor = new Color(0.76f, 0.84f, 0.86f, 1f);
        private static readonly Color SpeakingGreenColor = new Color(0.13f, 0.85f, 0.42f, 1f);
        private static readonly Color SelectedRingColor = new Color(1.00f, 0.74f, 0.12f, 0.92f);
        private static readonly Color TargetableRingColor = new Color(0.96f, 0.28f, 0.24f, 0.82f);
        private static readonly Color SelfRingColor = new Color(0.22f, 0.76f, 1.00f, 0.78f);

        private static readonly int BaseColorId = Shader.PropertyToID("_BaseColor");
        private static readonly int ColorId = Shader.PropertyToID("_Color");
        private static readonly int SmoothnessId = Shader.PropertyToID("_Smoothness");
        private static readonly int MetallicId = Shader.PropertyToID("_Metallic");
        private static readonly int EmissionColorId = Shader.PropertyToID("_EmissionColor");
        private static readonly int SurfaceId = Shader.PropertyToID("_Surface");
        private static readonly int BlendId = Shader.PropertyToID("_Blend");
        private static readonly int SrcBlendId = Shader.PropertyToID("_SrcBlend");
        private static readonly int DstBlendId = Shader.PropertyToID("_DstBlend");
        private static readonly int ZWriteId = Shader.PropertyToID("_ZWrite");

        public string PlayerId { get; private set; } = string.Empty;
        public int SeatIndex { get; private set; }
        public bool IsAlive { get; private set; } = true;

        private bool _isBuilt;
        private bool _isSilenced;
        private bool _isSpeaking;
        private bool _isSelected;
        private bool _isTargetable;
        private bool _isMe;
        private float _floatPhaseOffset;
        private Color _activeRingBaseColor = Color.clear;

        private GameObject? _logRoot;
        private GameObject? _characterRoot;
        private GameObject? _hatRoot;
        private GameObject? _silencerRoot;
        private GameObject? _highlightRingObject;
        private Transform? _billboardTransform;

        private Material? _shirtMaterial;
        private Material? _ghostMaterial;
        private Material? _highlightRingMaterial;

        private readonly Dictionary<HatStyle, GameObject> _hatObjects = new Dictionary<HatStyle, GameObject>();
        private readonly Dictionary<Renderer, Material[]> _characterOriginalMaterials = new Dictionary<Renderer, Material[]>();
        private readonly List<Material> _ownedMaterials = new List<Material>();
        private readonly List<Mesh> _ownedMeshes = new List<Mesh>();

        private Image? _billboardPanelImage;
        private Image? _speakingBorderImage;
        private GameObject? _soundwaveRoot;
        private readonly RectTransform[] _soundwaveBars = new RectTransform[3];
        private TextMeshProUGUI? _nameText;
        private TextMeshProUGUI? _roleText;
        private GameObject? _silencedBadgeObject;
        private TextMeshProUGUI? _silencedBadgeText;
        private GameObject? _voteBadgeObject;
        private TextMeshProUGUI? _voteBadgeText;
        private GameObject? _deadBadgeObject;
        private TextMeshProUGUI? _deadBadgeText;

        private string _displayName = string.Empty;
        private bool _isHost;
        private bool _isBot;
        private int _voteCount;
        private string? _revealedRoleLabel;
        private bool _isWolfAlly;
        private bool _isLover;

        public void Initialize(PlayerState player)
        {
            if (player == null)
            {
                throw new ArgumentNullException(nameof(player));
            }

            if (_isBuilt)
            {
                CleanupGeneratedObjects();
            }

            PlayerId = player.Id ?? string.Empty;
            SeatIndex = player.SeatIndex;
            IsAlive = player.IsAlive;
            _floatPhaseOffset = (SeatIndex * 0.85f) % (Mathf.PI * 2f);

            gameObject.name = $"PlayerAvatar_{SeatIndex}_{PlayerId}";

            CreateSharedMaterials();
            BuildWoodenLog();
            BuildSeatedCharacter();
            BuildSilencerSeal();
            BuildGroundHighlightRing();
            ConfigureRaycastCollider();
            BuildWorldSpaceBillboard();

            _isBuilt = true;

            if (player.Appearance != null)
            {
                UpdateAppearance(player.Appearance);
            }
            else
            {
                ApplyShirtColor(DefaultShirtColor);
                ApplyHatStyle(HatStyle.None);
            }

            SetAlive(player.IsAlive);
            SetSilenced(player.IsSilenced);
            SetSpeaking(false);
            SetHighlight(false, false, false);
            SetMetadata(
                string.IsNullOrWhiteSpace(player.DisplayName) ? $"Người chơi {SeatIndex + 1}" : player.DisplayName,
                player.IsHost,
                player.IsBot,
                0,
                null,
                false,
                false);
        }

        public void UpdateAppearance(PlayerAppearance appearance)
        {
            if (appearance == null || !_isBuilt)
            {
                return;
            }

            Color shirtColor = ParseHexColor(appearance.ShirtColor, DefaultShirtColor);
            ApplyShirtColor(shirtColor);
            ApplyHatStyle(appearance.Hat);
        }

        public void SetAlive(bool isAlive)
        {
            IsAlive = isAlive;

            if (!_isBuilt)
            {
                return;
            }

            if (isAlive)
            {
                foreach (KeyValuePair<Renderer, Material[]> entry in _characterOriginalMaterials)
                {
                    if (entry.Key != null)
                    {
                        entry.Key.sharedMaterials = entry.Value;
                    }
                }

                if (_characterRoot != null)
                {
                    _characterRoot.transform.localPosition = Vector3.zero;
                    _characterRoot.transform.localRotation = Quaternion.identity;
                }
            }
            else if (_ghostMaterial != null)
            {
                foreach (KeyValuePair<Renderer, Material[]> entry in _characterOriginalMaterials)
                {
                    if (entry.Key == null)
                    {
                        continue;
                    }

                    int matCount = Mathf.Max(1, entry.Value.Length);
                    Material[] ghostMats = new Material[matCount];
                    for (int i = 0; i < matCount; i++)
                    {
                        ghostMats[i] = _ghostMaterial;
                    }

                    entry.Key.sharedMaterials = ghostMats;
                }
            }

            if (_deadBadgeObject != null)
            {
                _deadBadgeObject.SetActive(!isAlive);
            }

            if (_billboardPanelImage != null)
            {
                _billboardPanelImage.color = isAlive
                    ? new Color(0.07f, 0.09f, 0.14f, 0.84f)
                    : new Color(0.05f, 0.14f, 0.18f, 0.72f);
            }
        }

        public void SetSilenced(bool isSilenced)
        {
            _isSilenced = isSilenced;

            if (_silencerRoot != null)
            {
                _silencerRoot.SetActive(isSilenced);
            }

            if (_silencedBadgeObject != null)
            {
                _silencedBadgeObject.SetActive(isSilenced);
            }
        }

        public void SetSpeaking(bool isSpeaking)
        {
            _isSpeaking = isSpeaking;

            if (_speakingBorderImage != null)
            {
                _speakingBorderImage.gameObject.SetActive(isSpeaking);
                if (isSpeaking)
                {
                    _speakingBorderImage.color = SpeakingGreenColor;
                }
            }

            if (_soundwaveRoot != null)
            {
                _soundwaveRoot.SetActive(isSpeaking);
            }
        }

        public void SetHighlight(bool isSelected, bool isTargetable, bool isMe)
        {
            _isSelected = isSelected;
            _isTargetable = isTargetable;
            _isMe = isMe;

            if (_highlightRingObject == null || _highlightRingMaterial == null)
            {
                return;
            }

            bool visible = isSelected || isTargetable || isMe;
            _highlightRingObject.SetActive(visible);

            if (!visible)
            {
                _activeRingBaseColor = Color.clear;
                return;
            }

            if (isSelected)
            {
                _activeRingBaseColor = SelectedRingColor;
            }
            else if (isTargetable)
            {
                _activeRingBaseColor = TargetableRingColor;
            }
            else
            {
                _activeRingBaseColor = SelfRingColor;
            }

            SetMaterialColor(_highlightRingMaterial, _activeRingBaseColor);
        }

        public void SetMetadata(
            string displayName,
            bool isHost,
            bool isBot,
            int voteCount,
            string? revealedRoleLabel,
            bool isWolfAlly,
            bool isLover)
        {
            _displayName = string.IsNullOrWhiteSpace(displayName) ? $"Người chơi {SeatIndex + 1}" : displayName;
            _isHost = isHost;
            _isBot = isBot;
            _voteCount = Mathf.Max(0, voteCount);
            _revealedRoleLabel = revealedRoleLabel;
            _isWolfAlly = isWolfAlly;
            _isLover = isLover;

            RefreshBillboardTexts();
        }

        private void Update()
        {
            if (!_isBuilt)
            {
                return;
            }

            float time = Time.time;

            if (!IsAlive && _characterRoot != null)
            {
                float targetY = GhostFloatBaseHeight + Mathf.Sin(time * GhostBobSpeed + _floatPhaseOffset) * GhostBobAmplitude;
                Vector3 currentPos = _characterRoot.transform.localPosition;
                currentPos.y = Mathf.Lerp(currentPos.y, targetY, Time.deltaTime * 5f);
                _characterRoot.transform.localPosition = currentPos;

                float gentleYaw = Mathf.Sin(time * 1.1f + _floatPhaseOffset) * 5.5f;
                _characterRoot.transform.localRotation = Quaternion.Euler(0f, gentleYaw, 0f);
            }

            if (_isSilenced && _silencerRoot != null && _silencerRoot.activeSelf)
            {
                float bob = Mathf.Sin(time * 3.2f + _floatPhaseOffset) * 0.015f;
                _silencerRoot.transform.localPosition = new Vector3(0f, 1.48f + bob, 0.34f);
            }

            if (_highlightRingObject != null && _highlightRingObject.activeSelf && _highlightRingMaterial != null)
            {
                float pulseSpeed = _isSelected ? 5.2f : (_isTargetable ? 3.8f : 2.2f);
                float pulseAmplitude = _isSelected ? 0.09f : (_isTargetable ? 0.06f : 0.03f);
                float pulse = Mathf.Sin(time * pulseSpeed + _floatPhaseOffset) * 0.5f + 0.5f;

                float scale = 1f + pulse * pulseAmplitude;
                _highlightRingObject.transform.localScale = new Vector3(scale, 1f, scale);

                Color pulsedColor = _activeRingBaseColor;
                pulsedColor.a = Mathf.Clamp01(_activeRingBaseColor.a * (0.68f + 0.32f * pulse));
                SetMaterialColor(_highlightRingMaterial, pulsedColor);
            }
        }

        private void LateUpdate()
        {
            if (!_isBuilt)
            {
                return;
            }

            if (_billboardTransform != null)
            {
                Camera? mainCam = Camera.main;
                if (mainCam != null)
                {
                    Quaternion targetRotation = mainCam.transform.rotation;
                    _billboardTransform.rotation = Quaternion.Slerp(
                        _billboardTransform.rotation,
                        targetRotation,
                        Mathf.Clamp01(Time.deltaTime * BillboardTurnSpeed));
                }

                float ghostOffset = !IsAlive && _characterRoot != null ? _characterRoot.transform.localPosition.y : 0f;
                _billboardTransform.localPosition = new Vector3(0f, BillboardHeight + ghostOffset, 0f);
            }

            if (_isSpeaking)
            {
                float t = Time.time;

                for (int i = 0; i < _soundwaveBars.Length; i++)
                {
                    RectTransform bar = _soundwaveBars[i];
                    if (bar == null)
                    {
                        continue;
                    }

                    float speed = 11f + i * 3.4f;
                    float phase = i * 1.45f + _floatPhaseOffset;
                    float wave = Mathf.Abs(Mathf.Sin(t * speed + phase));
                    float secondary = Mathf.Abs(Mathf.Cos(t * (speed * 0.63f) - phase));
                    float height = Mathf.Lerp(6f, 26f, wave * 0.7f + secondary * 0.3f);

                    Vector2 size = bar.sizeDelta;
                    size.y = height;
                    bar.sizeDelta = size;
                }

                if (_speakingBorderImage != null)
                {
                    float glow = 0.72f + 0.28f * (Mathf.Sin(t * 7.5f) * 0.5f + 0.5f);
                    Color borderColor = SpeakingGreenColor;
                    borderColor.a = glow;
                    _speakingBorderImage.color = borderColor;
                }
            }
        }

        private void OnDestroy()
        {
            CleanupGeneratedObjects();
        }

        private void CreateSharedMaterials()
        {
            _shirtMaterial = CreateOpaqueMaterial("AvatarShirtMat", DefaultShirtColor, 0.20f);
            _ghostMaterial = CreateGhostMaterial();
            _highlightRingMaterial = CreateUnlitTransparentMaterial("HighlightRingMat", SelectedRingColor);
        }

        private void BuildWoodenLog()
        {
            _logRoot = new GameObject("WoodenLog");
            _logRoot.transform.SetParent(transform, false);

            Material barkMat = CreateOpaqueMaterial("WoodBarkMat", WoodBarkColor, 0.12f);
            Material coreMat = CreateOpaqueMaterial("WoodCoreMat", WoodCoreColor, 0.16f);

            CreatePrimitivePart(
                "LogBody",
                PrimitiveType.Cylinder,
                _logRoot.transform,
                new Vector3(0f, 0.22f, -0.02f),
                Quaternion.Euler(0f, 0f, 90f),
                new Vector3(0.44f, 0.56f, 0.44f),
                barkMat,
                false);

            CreatePrimitivePart(
                "LogEndLeft",
                PrimitiveType.Cylinder,
                _logRoot.transform,
                new Vector3(-0.565f, 0.22f, -0.02f),
                Quaternion.Euler(0f, 0f, 90f),
                new Vector3(0.37f, 0.012f, 0.37f),
                coreMat,
                false);

            CreatePrimitivePart(
                "LogEndRight",
                PrimitiveType.Cylinder,
                _logRoot.transform,
                new Vector3(0.565f, 0.22f, -0.02f),
                Quaternion.Euler(0f, 0f, 90f),
                new Vector3(0.37f, 0.012f, 0.37f),
                coreMat,
                false);
        }

        private void BuildSeatedCharacter()
        {
            _characterRoot = new GameObject("CharacterRoot");
            _characterRoot.transform.SetParent(transform, false);

            Material skinMat = CreateOpaqueMaterial("SkinMat", SkinColor, 0.22f);
            Material pantsMat = CreateOpaqueMaterial("PantsMat", PantsColor, 0.15f);
            Material bootsMat = CreateOpaqueMaterial("BootsMat", BootsColor, 0.18f);
            Material beltMat = CreateOpaqueMaterial("BeltMat", BeltColor, 0.25f);
            Material buckleMat = CreateOpaqueMaterial("BuckleMat", BeltBuckleColor, 0.65f, 0.7f);
            Material eyeMat = CreateOpaqueMaterial("EyeMat", EyeColor, 0.55f);
            Material shirtMat = _shirtMaterial ?? CreateOpaqueMaterial("ShirtFallbackMat", DefaultShirtColor, 0.2f);

            // Seated Legs: left & right thighs, calves, and boots
            float[] sideSigns = { -1f, 1f };
            for (int i = 0; i < sideSigns.Length; i++)
            {
                float side = sideSigns[i];
                string prefix = side < 0f ? "Left" : "Right";

                CreatePrimitivePart(
                    $"{prefix}Thigh",
                    PrimitiveType.Capsule,
                    _characterRoot.transform,
                    new Vector3(side * 0.14f, 0.48f, 0.18f),
                    Quaternion.Euler(84f, side * 6f, 0f),
                    new Vector3(0.16f, 0.21f, 0.16f),
                    pantsMat,
                    true);

                CreatePrimitivePart(
                    $"{prefix}Calf",
                    PrimitiveType.Cylinder,
                    _characterRoot.transform,
                    new Vector3(side * 0.15f, 0.26f, 0.36f),
                    Quaternion.Euler(-6f, 0f, 0f),
                    new Vector3(0.14f, 0.22f, 0.14f),
                    pantsMat,
                    true);

                CreatePrimitivePart(
                    $"{prefix}Boot",
                    PrimitiveType.Cube,
                    _characterRoot.transform,
                    new Vector3(side * 0.15f, 0.07f, 0.41f),
                    Quaternion.identity,
                    new Vector3(0.15f, 0.12f, 0.24f),
                    bootsMat,
                    true);
            }

            // Pelvis base seated on log
            CreatePrimitivePart(
                "Pelvis",
                PrimitiveType.Cylinder,
                _characterRoot.transform,
                new Vector3(0f, 0.50f, 0.00f),
                Quaternion.identity,
                new Vector3(0.48f, 0.10f, 0.36f),
                pantsMat,
                true);

            // Tunic cylinder torso colored with ShirtColor
            CreatePrimitivePart(
                "Tunic",
                PrimitiveType.Cylinder,
                _characterRoot.transform,
                new Vector3(0f, 0.88f, 0.00f),
                Quaternion.identity,
                new Vector3(0.54f, 0.36f, 0.40f),
                shirtMat,
                true);

            // Tunic hem skirt flare
            CreatePrimitivePart(
                "TunicHem",
                PrimitiveType.Cylinder,
                _characterRoot.transform,
                new Vector3(0f, 0.56f, 0.02f),
                Quaternion.identity,
                new Vector3(0.57f, 0.07f, 0.44f),
                shirtMat,
                true);

            // Belt + Buckle
            CreatePrimitivePart(
                "Belt",
                PrimitiveType.Cylinder,
                _characterRoot.transform,
                new Vector3(0f, 0.65f, 0.00f),
                Quaternion.identity,
                new Vector3(0.57f, 0.055f, 0.43f),
                beltMat,
                true);

            CreatePrimitivePart(
                "BeltBuckle",
                PrimitiveType.Cube,
                _characterRoot.transform,
                new Vector3(0f, 0.65f, 0.22f),
                Quaternion.identity,
                new Vector3(0.11f, 0.09f, 0.04f),
                buckleMat,
                true);

            // Arms resting forward toward knees
            for (int i = 0; i < sideSigns.Length; i++)
            {
                float side = sideSigns[i];
                string prefix = side < 0f ? "Left" : "Right";

                CreatePrimitivePart(
                    $"{prefix}UpperArm",
                    PrimitiveType.Capsule,
                    _characterRoot.transform,
                    new Vector3(side * 0.33f, 0.96f, 0.03f),
                    Quaternion.Euler(20f, 0f, side * -16f),
                    new Vector3(0.14f, 0.20f, 0.14f),
                    shirtMat,
                    true);

                CreatePrimitivePart(
                    $"{prefix}Forearm",
                    PrimitiveType.Capsule,
                    _characterRoot.transform,
                    new Vector3(side * 0.30f, 0.72f, 0.18f),
                    Quaternion.Euler(68f, side * -18f, 0f),
                    new Vector3(0.12f, 0.18f, 0.12f),
                    shirtMat,
                    true);

                CreatePrimitivePart(
                    $"{prefix}Hand",
                    PrimitiveType.Sphere,
                    _characterRoot.transform,
                    new Vector3(side * 0.22f, 0.62f, 0.30f),
                    Quaternion.identity,
                    new Vector3(0.12f, 0.11f, 0.12f),
                    skinMat,
                    true);
            }

            // Neck & Low-Poly Head
            CreatePrimitivePart(
                "Neck",
                PrimitiveType.Cylinder,
                _characterRoot.transform,
                new Vector3(0f, 1.28f, 0f),
                Quaternion.identity,
                new Vector3(0.16f, 0.09f, 0.16f),
                skinMat,
                true);

            GameObject headObject = CreatePrimitivePart(
                "Head",
                PrimitiveType.Sphere,
                _characterRoot.transform,
                new Vector3(0f, 1.54f, 0.01f),
                Quaternion.identity,
                new Vector3(0.44f, 0.46f, 0.44f),
                skinMat,
                true);

            // Eyes
            CreatePrimitivePart(
                "LeftEye",
                PrimitiveType.Sphere,
                _characterRoot.transform,
                new Vector3(-0.095f, 1.57f, 0.205f),
                Quaternion.identity,
                new Vector3(0.062f, 0.068f, 0.055f),
                eyeMat,
                true);

            CreatePrimitivePart(
                "RightEye",
                PrimitiveType.Sphere,
                _characterRoot.transform,
                new Vector3(0.095f, 1.57f, 0.205f),
                Quaternion.identity,
                new Vector3(0.062f, 0.068f, 0.055f),
                eyeMat,
                true);

            // Nose
            CreatePrimitivePart(
                "Nose",
                PrimitiveType.Cube,
                _characterRoot.transform,
                new Vector3(0f, 1.51f, 0.235f),
                Quaternion.Euler(14f, 0f, 0f),
                new Vector3(0.055f, 0.075f, 0.065f),
                skinMat,
                true);

            // Hat Mount Root
            _hatRoot = new GameObject("HatRoot");
            _hatRoot.transform.SetParent(headObject.transform.parent, false);
            _hatRoot.transform.localPosition = new Vector3(0f, 1.72f, 0.01f);

            BuildAllHats(_hatRoot.transform);
        }

        private void BuildAllHats(Transform hatParent)
        {
            _hatObjects.Clear();

            // 1. HatStyle.None
            GameObject noneHat = new GameObject("Hat_None");
            noneHat.transform.SetParent(hatParent, false);
            _hatObjects[HatStyle.None] = noneHat;

            // 2. HatStyle.Beanie
            GameObject beanieHat = new GameObject("Hat_Beanie");
            beanieHat.transform.SetParent(hatParent, false);
            Material beanieMainMat = CreateOpaqueMaterial("BeanieMainMat", new Color(0.78f, 0.20f, 0.24f, 1f), 0.12f);
            Material beanieCuffMat = CreateOpaqueMaterial("BeanieCuffMat", new Color(0.62f, 0.14f, 0.18f, 1f), 0.10f);
            Material beaniePomMat = CreateOpaqueMaterial("BeaniePomMat", new Color(0.95f, 0.92f, 0.88f, 1f), 0.10f);

            CreatePrimitivePart(
                "BeanieDome",
                PrimitiveType.Sphere,
                beanieHat.transform,
                new Vector3(0f, 0.01f, -0.01f),
                Quaternion.identity,
                new Vector3(0.45f, 0.34f, 0.45f),
                beanieMainMat,
                true);

            CreatePrimitivePart(
                "BeanieCuff",
                PrimitiveType.Cylinder,
                beanieHat.transform,
                new Vector3(0f, -0.04f, -0.005f),
                Quaternion.identity,
                new Vector3(0.48f, 0.065f, 0.48f),
                beanieCuffMat,
                true);

            CreatePrimitivePart(
                "BeaniePom",
                PrimitiveType.Sphere,
                beanieHat.transform,
                new Vector3(0f, 0.19f, -0.02f),
                Quaternion.identity,
                new Vector3(0.13f, 0.13f, 0.13f),
                beaniePomMat,
                true);
            _hatObjects[HatStyle.Beanie] = beanieHat;

            // 3. HatStyle.Witch
            GameObject witchHat = new GameObject("Hat_Witch");
            witchHat.transform.SetParent(hatParent, false);
            Material witchMat = CreateOpaqueMaterial("WitchHatMat", new Color(0.16f, 0.11f, 0.26f, 1f), 0.18f);
            Material witchBandMat = CreateOpaqueMaterial("WitchBandMat", new Color(0.62f, 0.22f, 0.85f, 1f), 0.35f);
            Material witchBuckleMat = CreateOpaqueMaterial("WitchBuckleMat", new Color(0.95f, 0.78f, 0.22f, 1f), 0.65f, 0.7f);

            CreatePrimitivePart(
                "WitchBrim",
                PrimitiveType.Cylinder,
                witchHat.transform,
                new Vector3(0f, -0.01f, 0f),
                Quaternion.Euler(-4f, 0f, 0f),
                new Vector3(0.84f, 0.025f, 0.84f),
                witchMat,
                true);

            CreatePrimitivePart(
                "WitchBand",
                PrimitiveType.Cylinder,
                witchHat.transform,
                new Vector3(0f, 0.04f, 0f),
                Quaternion.identity,
                new Vector3(0.44f, 0.045f, 0.44f),
                witchBandMat,
                true);

            CreatePrimitivePart(
                "WitchBuckle",
                PrimitiveType.Cube,
                witchHat.transform,
                new Vector3(0f, 0.045f, 0.22f),
                Quaternion.identity,
                new Vector3(0.09f, 0.075f, 0.03f),
                witchBuckleMat,
                true);

            Mesh witchConeMesh = CreateConeMesh(0.22f, 0.56f, 10);
            CreateCustomMeshPart(
                "WitchCone",
                witchConeMesh,
                witchHat.transform,
                new Vector3(0f, 0.04f, -0.02f),
                Quaternion.Euler(-10f, 0f, 6f),
                Vector3.one,
                witchMat,
                true);
            _hatObjects[HatStyle.Witch] = witchHat;

            // 4. HatStyle.Straw
            GameObject strawHat = new GameObject("Hat_Straw");
            strawHat.transform.SetParent(hatParent, false);
            Material strawMat = CreateOpaqueMaterial("StrawMat", new Color(0.91f, 0.79f, 0.44f, 1f), 0.10f);
            Material strawRibbonMat = CreateOpaqueMaterial("StrawRibbonMat", new Color(0.82f, 0.16f, 0.16f, 1f), 0.22f);

            CreatePrimitivePart(
                "StrawBrim",
                PrimitiveType.Cylinder,
                strawHat.transform,
                new Vector3(0f, -0.01f, 0f),
                Quaternion.identity,
                new Vector3(0.88f, 0.022f, 0.88f),
                strawMat,
                true);

            CreatePrimitivePart(
                "StrawCrown",
                PrimitiveType.Cylinder,
                strawHat.transform,
                new Vector3(0f, 0.10f, 0f),
                Quaternion.identity,
                new Vector3(0.46f, 0.12f, 0.46f),
                strawMat,
                true);

            CreatePrimitivePart(
                "StrawRibbon",
                PrimitiveType.Cylinder,
                strawHat.transform,
                new Vector3(0f, 0.035f, 0f),
                Quaternion.identity,
                new Vector3(0.475f, 0.038f, 0.475f),
                strawRibbonMat,
                true);
            _hatObjects[HatStyle.Straw] = strawHat;

            // 5. HatStyle.Crown
            GameObject crownHat = new GameObject("Hat_Crown");
            crownHat.transform.SetParent(hatParent, false);
            Material goldMat = CreateOpaqueMaterial("CrownGoldMat", new Color(0.98f, 0.80f, 0.18f, 1f), 0.72f, 0.82f);
            Material rubyMat = CreateOpaqueMaterial("CrownRubyMat", new Color(0.90f, 0.12f, 0.22f, 1f), 0.80f);
            Material emeraldMat = CreateOpaqueMaterial("CrownEmeraldMat", new Color(0.10f, 0.78f, 0.42f, 1f), 0.80f);

            CreatePrimitivePart(
                "CrownBand",
                PrimitiveType.Cylinder,
                crownHat.transform,
                new Vector3(0f, 0.02f, 0f),
                Quaternion.identity,
                new Vector3(0.44f, 0.065f, 0.44f),
                goldMat,
                true);

            Mesh spikeMesh = CreateConeMesh(0.055f, 0.15f, 4);
            const int spikeCount = 5;
            for (int i = 0; i < spikeCount; i++)
            {
                float angle = (i / (float)spikeCount) * Mathf.PI * 2f;
                float radius = 0.185f;
                Vector3 pos = new Vector3(Mathf.Sin(angle) * radius, 0.07f, Mathf.Cos(angle) * radius);
                Quaternion rot = Quaternion.Euler(0f, angle * Mathf.Rad2Deg, 0f);

                CreateCustomMeshPart(
                    $"CrownSpike_{i}",
                    spikeMesh,
                    crownHat.transform,
                    pos,
                    rot,
                    Vector3.one,
                    goldMat,
                    true);

                Material gemMat = i % 2 == 0 ? rubyMat : emeraldMat;
                Vector3 gemPos = new Vector3(Mathf.Sin(angle) * 0.225f, 0.02f, Mathf.Cos(angle) * 0.225f);
                CreatePrimitivePart(
                    $"CrownGem_{i}",
                    PrimitiveType.Sphere,
                    crownHat.transform,
                    gemPos,
                    Quaternion.identity,
                    new Vector3(0.045f, 0.045f, 0.045f),
                    gemMat,
                    true);
            }
            _hatObjects[HatStyle.Crown] = crownHat;

            // 6. HatStyle.Bandana
            GameObject bandanaHat = new GameObject("Hat_Bandana");
            bandanaHat.transform.SetParent(hatParent, false);
            Material bandanaMat = CreateOpaqueMaterial("BandanaMat", new Color(0.14f, 0.56f, 0.76f, 1f), 0.16f);
            Material bandanaAccentMat = CreateOpaqueMaterial("BandanaAccentMat", new Color(0.95f, 0.95f, 0.95f, 1f), 0.14f);

            CreatePrimitivePart(
                "BandanaWrap",
                PrimitiveType.Cylinder,
                bandanaHat.transform,
                new Vector3(0f, -0.045f, 0f),
                Quaternion.identity,
                new Vector3(0.47f, 0.055f, 0.47f),
                bandanaMat,
                true);

            CreatePrimitivePart(
                "BandanaTop",
                PrimitiveType.Sphere,
                bandanaHat.transform,
                new Vector3(0f, -0.01f, -0.01f),
                Quaternion.identity,
                new Vector3(0.44f, 0.24f, 0.44f),
                bandanaMat,
                true);

            CreatePrimitivePart(
                "BandanaStripe",
                PrimitiveType.Cylinder,
                bandanaHat.transform,
                new Vector3(0f, -0.045f, 0f),
                Quaternion.identity,
                new Vector3(0.48f, 0.014f, 0.48f),
                bandanaAccentMat,
                true);

            CreatePrimitivePart(
                "BandanaKnot",
                PrimitiveType.Sphere,
                bandanaHat.transform,
                new Vector3(0f, -0.05f, -0.24f),
                Quaternion.identity,
                new Vector3(0.09f, 0.08f, 0.09f),
                bandanaMat,
                true);

            CreatePrimitivePart(
                "BandanaTailLeft",
                PrimitiveType.Cube,
                bandanaHat.transform,
                new Vector3(-0.06f, -0.13f, -0.29f),
                Quaternion.Euler(28f, -18f, -14f),
                new Vector3(0.065f, 0.20f, 0.025f),
                bandanaMat,
                true);

            CreatePrimitivePart(
                "BandanaTailRight",
                PrimitiveType.Cube,
                bandanaHat.transform,
                new Vector3(0.06f, -0.14f, -0.29f),
                Quaternion.Euler(22f, 18f, 16f),
                new Vector3(0.065f, 0.22f, 0.025f),
                bandanaMat,
                true);
            _hatObjects[HatStyle.Bandana] = bandanaHat;

            ApplyHatStyle(HatStyle.None);
        }

        private void BuildSilencerSeal()
        {
            if (_characterRoot == null)
            {
                return;
            }

            _silencerRoot = new GameObject("SilencerSeal3D");
            _silencerRoot.transform.SetParent(_characterRoot.transform, false);
            _silencerRoot.transform.localPosition = new Vector3(0f, 1.48f, 0.34f);

            Material tapeMat = CreateOpaqueMaterial("SilencerTapeMat", TapeYellowColor, 0.25f);
            Material padlockMat = CreateOpaqueMaterial("SilencerPadlockMat", PadlockTealColor, 0.48f, 0.35f);
            Material metalMat = CreateOpaqueMaterial("SilencerShackleMat", PadlockMetalColor, 0.72f, 0.85f);
            Material keyholeMat = CreateOpaqueMaterial("SilencerKeyholeMat", EyeColor, 0.20f);

            // Crossed yellow warning tape strips
            CreatePrimitivePart(
                "TapeStripA",
                PrimitiveType.Cube,
                _silencerRoot.transform,
                Vector3.zero,
                Quaternion.Euler(0f, 0f, 24f),
                new Vector3(0.42f, 0.065f, 0.018f),
                tapeMat,
                false);

            CreatePrimitivePart(
                "TapeStripB",
                PrimitiveType.Cube,
                _silencerRoot.transform,
                new Vector3(0f, 0f, 0.008f),
                Quaternion.Euler(0f, 0f, -24f),
                new Vector3(0.42f, 0.065f, 0.018f),
                tapeMat,
                false);

            // Teal padlock centered on crossed tape
            GameObject padlockGroup = new GameObject("Padlock");
            padlockGroup.transform.SetParent(_silencerRoot.transform, false);
            padlockGroup.transform.localPosition = new Vector3(0f, -0.02f, 0.045f);

            CreatePrimitivePart(
                "PadlockBody",
                PrimitiveType.Cube,
                padlockGroup.transform,
                Vector3.zero,
                Quaternion.identity,
                new Vector3(0.15f, 0.14f, 0.065f),
                padlockMat,
                false);

            CreatePrimitivePart(
                "PadlockKeyhole",
                PrimitiveType.Cylinder,
                padlockGroup.transform,
                new Vector3(0f, -0.005f, 0.034f),
                Quaternion.Euler(90f, 0f, 0f),
                new Vector3(0.032f, 0.005f, 0.032f),
                keyholeMat,
                false);

            // U-shaped metallic shackle
            CreatePrimitivePart(
                "ShackleLeft",
                PrimitiveType.Cylinder,
                padlockGroup.transform,
                new Vector3(-0.042f, 0.105f, 0f),
                Quaternion.identity,
                new Vector3(0.024f, 0.048f, 0.024f),
                metalMat,
                false);

            CreatePrimitivePart(
                "ShackleRight",
                PrimitiveType.Cylinder,
                padlockGroup.transform,
                new Vector3(0.042f, 0.105f, 0f),
                Quaternion.identity,
                new Vector3(0.024f, 0.048f, 0.024f),
                metalMat,
                false);

            CreatePrimitivePart(
                "ShackleTop",
                PrimitiveType.Cylinder,
                padlockGroup.transform,
                new Vector3(0f, 0.148f, 0f),
                Quaternion.Euler(0f, 0f, 90f),
                new Vector3(0.024f, 0.046f, 0.024f),
                metalMat,
                false);

            _silencerRoot.SetActive(false);
        }

        private void BuildGroundHighlightRing()
        {
            Mesh ringMesh = CreateRingMesh(0.72f, 0.94f, 36);
            Material ringMat = _highlightRingMaterial ?? CreateUnlitTransparentMaterial("FallbackRingMat", SelectedRingColor);

            _highlightRingObject = CreateCustomMeshPart(
                "GroundHighlightRing",
                ringMesh,
                transform,
                new Vector3(0f, 0.03f, 0.04f),
                Quaternion.identity,
                Vector3.one,
                ringMat,
                false);

            _highlightRingObject.SetActive(false);
        }

        private void ConfigureRaycastCollider()
        {
            BoxCollider collider = GetComponent<BoxCollider>();
            if (collider == null)
            {
                collider = gameObject.AddComponent<BoxCollider>();
            }

            collider.center = new Vector3(0f, 1.05f, 0.05f);
            collider.size = new Vector3(1.12f, 2.15f, 1.12f);
            collider.isTrigger = false;
        }

        private void BuildWorldSpaceBillboard()
        {
            GameObject canvasObject = new GameObject("PlayerBillboardCanvas");
            canvasObject.transform.SetParent(transform, false);
            canvasObject.transform.localPosition = new Vector3(0f, BillboardHeight, 0f);
            canvasObject.transform.localScale = Vector3.one * BillboardWorldScale;
            _billboardTransform = canvasObject.transform;

            Canvas canvas = canvasObject.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.WorldSpace;
            canvas.sortingOrder = 10;

            CanvasScaler scaler = canvasObject.AddComponent<CanvasScaler>();
            scaler.dynamicPixelsPerUnit = 10f;

            RectTransform canvasRect = canvasObject.GetComponent<RectTransform>();
            canvasRect.sizeDelta = new Vector2(310f, 118f);

            // Speaking glowing green border (outer frame)
            GameObject borderObject = CreateUIObject("SpeakingBorder", canvasRect);
            RectTransform borderRect = borderObject.GetComponent<RectTransform>();
            StretchRect(borderRect, -7f, -7f, 7f, 7f);
            _speakingBorderImage = borderObject.AddComponent<Image>();
            _speakingBorderImage.color = SpeakingGreenColor;
            _speakingBorderImage.raycastTarget = false;
            borderObject.SetActive(false);

            // Dark translucent card panel
            GameObject panelObject = CreateUIObject("Panel", canvasRect);
            RectTransform panelRect = panelObject.GetComponent<RectTransform>();
            StretchRect(panelRect, 0f, 0f, 0f, 0f);
            _billboardPanelImage = panelObject.AddComponent<Image>();
            _billboardPanelImage.color = new Color(0.07f, 0.09f, 0.14f, 0.84f);
            _billboardPanelImage.raycastTarget = false;

            // Name Text (top row)
            _nameText = CreateTMPText(
                "DisplayNameText",
                panelRect,
                new Vector2(12f, -8f),
                new Vector2(236f, 34f),
                24f,
                FontStyles.Bold,
                Color.white,
                TextAlignmentOptions.MidlineLeft);

            // Animated 3-bar green soundwave indicator (top-right inside panel)
            _soundwaveRoot = CreateUIObject("SpeakingSoundwave", panelRect);
            RectTransform soundwaveRect = _soundwaveRoot.GetComponent<RectTransform>();
            soundwaveRect.anchorMin = new Vector2(1f, 1f);
            soundwaveRect.anchorMax = new Vector2(1f, 1f);
            soundwaveRect.pivot = new Vector2(1f, 1f);
            soundwaveRect.anchoredPosition = new Vector2(-12f, -10f);
            soundwaveRect.sizeDelta = new Vector2(36f, 28f);

            for (int i = 0; i < _soundwaveBars.Length; i++)
            {
                GameObject barObj = CreateUIObject($"SoundBar_{i}", soundwaveRect);
                RectTransform barRect = barObj.GetComponent<RectTransform>();
                barRect.anchorMin = new Vector2(0f, 0f);
                barRect.anchorMax = new Vector2(0f, 0f);
                barRect.pivot = new Vector2(0.5f, 0f);
                barRect.anchoredPosition = new Vector2(6f + i * 11f, 2f);
                barRect.sizeDelta = new Vector2(7f, 12f);

                Image barImage = barObj.AddComponent<Image>();
                barImage.color = SpeakingGreenColor;
                barImage.raycastTarget = false;

                _soundwaveBars[i] = barRect;
            }
            _soundwaveRoot.SetActive(false);

            // Role / Alliance / Lover Text (middle row)
            _roleText = CreateTMPText(
                "RoleAndAllianceText",
                panelRect,
                new Vector2(12f, -44f),
                new Vector2(286f, 28f),
                18f,
                FontStyles.Normal,
                new Color(0.98f, 0.84f, 0.36f, 1f),
                TextAlignmentOptions.MidlineLeft);
            _roleText.gameObject.SetActive(false);

            // Bottom badges container
            GameObject badgeRowObj = CreateUIObject("BadgeRow", panelRect);
            RectTransform badgeRowRect = badgeRowObj.GetComponent<RectTransform>();
            badgeRowRect.anchorMin = new Vector2(0f, 0f);
            badgeRowRect.anchorMax = new Vector2(1f, 0f);
            badgeRowRect.pivot = new Vector2(0.5f, 0f);
            badgeRowRect.anchoredPosition = new Vector2(0f, 8f);
            badgeRowRect.sizeDelta = new Vector2(-20f, 30f);

            HorizontalLayoutGroup layout = badgeRowObj.AddComponent<HorizontalLayoutGroup>();
            layout.spacing = 6f;
            layout.childAlignment = TextAnchor.MiddleLeft;
            layout.childControlWidth = true;
            layout.childControlHeight = true;
            layout.childForceExpandWidth = false;
            layout.childForceExpandHeight = false;

            // Silenced Badge ("🔇 Bị câm")
            (_silencedBadgeObject, _silencedBadgeText) = CreateBadge(
                "SilencedBadge",
                badgeRowRect,
                "🔇 Bị câm",
                new Color(0.82f, 0.56f, 0.06f, 0.95f),
                Color.white,
                98f);
            _silencedBadgeObject.SetActive(false);

            // Vote Count Badge
            (_voteBadgeObject, _voteBadgeText) = CreateBadge(
                "VoteBadge",
                badgeRowRect,
                "🗳 0",
                new Color(0.84f, 0.18f, 0.22f, 0.95f),
                Color.white,
                92f);
            _voteBadgeObject.SetActive(false);

            // Dead Ghost Badge
            (_deadBadgeObject, _deadBadgeText) = CreateBadge(
                "DeadBadge",
                badgeRowRect,
                "👻 Đã chết",
                new Color(0.10f, 0.48f, 0.58f, 0.92f),
                Color.white,
                104f);
            _deadBadgeObject.SetActive(false);
        }

        private void RefreshBillboardTexts()
        {
            if (_nameText != null)
            {
                string prefix = string.Empty;
                if (_isHost)
                {
                    prefix += "👑 ";
                }
                if (_isBot)
                {
                    prefix += "🤖 ";
                }

                _nameText.text = $"{prefix}{_displayName}";
            }

            if (_roleText != null)
            {
                List<string> tags = new List<string>(3);

                if (!string.IsNullOrWhiteSpace(_revealedRoleLabel))
                {
                    tags.Add(_revealedRoleLabel!);
                }

                if (_isWolfAlly)
                {
                    tags.Add("🐺 Sói");
                }

                if (_isLover)
                {
                    tags.Add("💘 Tình nhân");
                }

                bool hasRoleInfo = tags.Count > 0;
                _roleText.gameObject.SetActive(hasRoleInfo);
                if (hasRoleInfo)
                {
                    _roleText.text = string.Join(" • ", tags);
                    if (_isWolfAlly)
                    {
                        _roleText.color = new Color(1.00f, 0.36f, 0.32f, 1f);
                    }
                    else if (_isLover)
                    {
                        _roleText.color = new Color(1.00f, 0.52f, 0.78f, 1f);
                    }
                    else
                    {
                        _roleText.color = new Color(0.98f, 0.84f, 0.36f, 1f);
                    }
                }
            }

            if (_voteBadgeObject != null && _voteBadgeText != null)
            {
                bool showVotes = _voteCount > 0;
                _voteBadgeObject.SetActive(showVotes);
                if (showVotes)
                {
                    _voteBadgeText.text = $"🗳 {_voteCount} phiếu";
                }
            }

            if (_silencedBadgeObject != null)
            {
                _silencedBadgeObject.SetActive(_isSilenced);
            }

            if (_deadBadgeObject != null)
            {
                _deadBadgeObject.SetActive(!IsAlive);
            }
        }

        private void ApplyShirtColor(Color color)
        {
            if (_shirtMaterial != null)
            {
                SetMaterialColor(_shirtMaterial, color);
            }
        }

        private void ApplyHatStyle(HatStyle hatStyle)
        {
            foreach (KeyValuePair<HatStyle, GameObject> pair in _hatObjects)
            {
                if (pair.Value != null)
                {
                    pair.Value.SetActive(pair.Key == hatStyle);
                }
            }
        }

        private GameObject CreatePrimitivePart(
            string partName,
            PrimitiveType primitiveType,
            Transform parent,
            Vector3 localPosition,
            Quaternion localRotation,
            Vector3 localScale,
            Material material,
            bool registerForGhostSwap)
        {
            GameObject part = GameObject.CreatePrimitive(primitiveType);
            part.name = partName;
            part.transform.SetParent(parent, false);
            part.transform.localPosition = localPosition;
            part.transform.localRotation = localRotation;
            part.transform.localScale = localScale;

            Collider? partCollider = part.GetComponent<Collider>();
            if (partCollider != null)
            {
                Destroy(partCollider);
            }

            MeshRenderer renderer = part.GetComponent<MeshRenderer>();
            if (renderer != null)
            {
                renderer.sharedMaterial = material;
                renderer.shadowCastingMode = ShadowCastingMode.On;
                renderer.receiveShadows = true;

                if (registerForGhostSwap)
                {
                    _characterOriginalMaterials[renderer] = renderer.sharedMaterials;
                }
            }

            return part;
        }

        private GameObject CreateCustomMeshPart(
            string partName,
            Mesh mesh,
            Transform parent,
            Vector3 localPosition,
            Quaternion localRotation,
            Vector3 localScale,
            Material material,
            bool registerForGhostSwap)
        {
            GameObject part = new GameObject(partName);
            part.transform.SetParent(parent, false);
            part.transform.localPosition = localPosition;
            part.transform.localRotation = localRotation;
            part.transform.localScale = localScale;

            MeshFilter filter = part.AddComponent<MeshFilter>();
            filter.sharedMesh = mesh;

            MeshRenderer renderer = part.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = material;
            renderer.shadowCastingMode = registerForGhostSwap ? ShadowCastingMode.On : ShadowCastingMode.Off;
            renderer.receiveShadows = registerForGhostSwap;

            if (registerForGhostSwap)
            {
                _characterOriginalMaterials[renderer] = renderer.sharedMaterials;
            }

            return part;
        }

        private Material CreateOpaqueMaterial(string matName, Color color, float smoothness, float metallic = 0f)
        {
            Shader? shader = Shader.Find("Universal Render Pipeline/Lit")
                ?? Shader.Find("Universal Render Pipeline/Simple Lit")
                ?? Shader.Find("Standard");

            Material mat = new Material(shader);
            mat.name = matName;
            SetMaterialColor(mat, color);

            if (mat.HasProperty(SmoothnessId))
            {
                mat.SetFloat(SmoothnessId, smoothness);
            }

            if (mat.HasProperty(MetallicId))
            {
                mat.SetFloat(MetallicId, metallic);
            }

            _ownedMaterials.Add(mat);
            return mat;
        }

        private Material CreateGhostMaterial()
        {
            Shader? shader = Shader.Find("Universal Render Pipeline/Lit")
                ?? Shader.Find("Universal Render Pipeline/Unlit")
                ?? Shader.Find("Standard");

            Material mat = new Material(shader);
            mat.name = "GhostCyanMat";
            SetMaterialColor(mat, GhostCyanColor);

            if (mat.HasProperty(SurfaceId))
            {
                mat.SetFloat(SurfaceId, 1f);
            }

            if (mat.HasProperty(BlendId))
            {
                mat.SetFloat(BlendId, 0f);
            }

            if (mat.HasProperty(SrcBlendId))
            {
                mat.SetFloat(SrcBlendId, (float)BlendMode.SrcAlpha);
            }

            if (mat.HasProperty(DstBlendId))
            {
                mat.SetFloat(DstBlendId, (float)BlendMode.OneMinusSrcAlpha);
            }

            if (mat.HasProperty(ZWriteId))
            {
                mat.SetFloat(ZWriteId, 0f);
            }

            if (mat.HasProperty(SmoothnessId))
            {
                mat.SetFloat(SmoothnessId, 0.75f);
            }

            mat.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            mat.EnableKeyword("_EMISSION");
            if (mat.HasProperty(EmissionColorId))
            {
                mat.SetColor(EmissionColorId, GhostEmissionColor);
            }

            mat.SetOverrideTag("RenderType", "Transparent");
            mat.renderQueue = (int)RenderQueue.Transparent;

            _ownedMaterials.Add(mat);
            return mat;
        }

        private Material CreateUnlitTransparentMaterial(string matName, Color color)
        {
            Shader? shader = Shader.Find("Universal Render Pipeline/Unlit")
                ?? Shader.Find("Sprites/Default")
                ?? Shader.Find("Standard");

            Material mat = new Material(shader);
            mat.name = matName;
            SetMaterialColor(mat, color);

            if (mat.HasProperty(SurfaceId))
            {
                mat.SetFloat(SurfaceId, 1f);
            }

            if (mat.HasProperty(BlendId))
            {
                mat.SetFloat(BlendId, 0f);
            }

            if (mat.HasProperty(SrcBlendId))
            {
                mat.SetFloat(SrcBlendId, (float)BlendMode.SrcAlpha);
            }

            if (mat.HasProperty(DstBlendId))
            {
                mat.SetFloat(DstBlendId, (float)BlendMode.OneMinusSrcAlpha);
            }

            if (mat.HasProperty(ZWriteId))
            {
                mat.SetFloat(ZWriteId, 0f);
            }

            mat.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            mat.SetOverrideTag("RenderType", "Transparent");
            mat.renderQueue = (int)RenderQueue.Transparent;

            _ownedMaterials.Add(mat);
            return mat;
        }

        private Mesh CreateConeMesh(float radius, float height, int segments)
        {
            int segCount = Mathf.Max(3, segments);
            Mesh mesh = new Mesh { name = "ProceduralConeMesh" };

            int vertexCount = segCount + 2;
            Vector3[] vertices = new Vector3[vertexCount];
            vertices[0] = new Vector3(0f, height, 0f); // Apex
            vertices[1] = Vector3.zero;                // Base center

            for (int i = 0; i < segCount; i++)
            {
                float angle = (i / (float)segCount) * Mathf.PI * 2f;
                vertices[i + 2] = new Vector3(Mathf.Cos(angle) * radius, 0f, Mathf.Sin(angle) * radius);
            }

            int[] triangles = new int[segCount * 6];
            int tri = 0;

            for (int i = 0; i < segCount; i++)
            {
                int current = i + 2;
                int next = ((i + 1) % segCount) + 2;

                // Side face
                triangles[tri++] = 0;
                triangles[tri++] = next;
                triangles[tri++] = current;

                // Bottom cap
                triangles[tri++] = 1;
                triangles[tri++] = current;
                triangles[tri++] = next;
            }

            mesh.vertices = vertices;
            mesh.triangles = triangles;
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();

            _ownedMeshes.Add(mesh);
            return mesh;
        }

        private Mesh CreateRingMesh(float innerRadius, float outerRadius, int segments)
        {
            int segCount = Mathf.Max(8, segments);
            Mesh mesh = new Mesh { name = "ProceduralRingMesh" };

            Vector3[] vertices = new Vector3[segCount * 2];
            Vector3[] normals = new Vector3[segCount * 2];
            Vector2[] uvs = new Vector2[segCount * 2];
            int[] triangles = new int[segCount * 6];

            for (int i = 0; i < segCount; i++)
            {
                float t = i / (float)segCount;
                float angle = t * Mathf.PI * 2f;
                float cos = Mathf.Cos(angle);
                float sin = Mathf.Sin(angle);

                int innerIdx = i * 2;
                int outerIdx = innerIdx + 1;

                vertices[innerIdx] = new Vector3(cos * innerRadius, 0f, sin * innerRadius);
                vertices[outerIdx] = new Vector3(cos * outerRadius, 0f, sin * outerRadius);

                normals[innerIdx] = Vector3.up;
                normals[outerIdx] = Vector3.up;

                uvs[innerIdx] = new Vector2(t, 0f);
                uvs[outerIdx] = new Vector2(t, 1f);

                int nextInner = ((i + 1) % segCount) * 2;
                int nextOuter = nextInner + 1;

                int triBase = i * 6;
                triangles[triBase] = innerIdx;
                triangles[triBase + 1] = outerIdx;
                triangles[triBase + 2] = nextOuter;

                triangles[triBase + 3] = innerIdx;
                triangles[triBase + 4] = nextOuter;
                triangles[triBase + 5] = nextInner;
            }

            mesh.vertices = vertices;
            mesh.normals = normals;
            mesh.uv = uvs;
            mesh.triangles = triangles;
            mesh.RecalculateBounds();

            _ownedMeshes.Add(mesh);
            return mesh;
        }

        private static GameObject CreateUIObject(string name, RectTransform parent)
        {
            GameObject obj = new GameObject(name, typeof(RectTransform));
            RectTransform rect = obj.GetComponent<RectTransform>();
            rect.SetParent(parent, false);
            return obj;
        }

        private static void StretchRect(RectTransform rect, float left, float bottom, float right, float top)
        {
            rect.anchorMin = Vector2.zero;
            rect.anchorMax = Vector2.one;
            rect.offsetMin = new Vector2(left, bottom);
            rect.offsetMax = new Vector2(right, top);
        }

        private static TextMeshProUGUI CreateTMPText(
            string name,
            RectTransform parent,
            Vector2 anchoredPosition,
            Vector2 sizeDelta,
            float fontSize,
            FontStyles fontStyle,
            Color color,
            TextAlignmentOptions alignment)
        {
            GameObject obj = CreateUIObject(name, parent);
            RectTransform rect = obj.GetComponent<RectTransform>();
            rect.anchorMin = new Vector2(0f, 1f);
            rect.anchorMax = new Vector2(0f, 1f);
            rect.pivot = new Vector2(0f, 1f);
            rect.anchoredPosition = anchoredPosition;
            rect.sizeDelta = sizeDelta;

            TextMeshProUGUI tmp = obj.AddComponent<TextMeshProUGUI>();
            tmp.fontSize = fontSize;
            tmp.fontStyle = fontStyle;
            tmp.color = color;
            tmp.alignment = alignment;
            tmp.textWrappingMode = TextWrappingModes.NoWrap;
            tmp.overflowMode = TextOverflowModes.Ellipsis;
            tmp.raycastTarget = false;
            return tmp;
        }

        private static (GameObject badgeObject, TextMeshProUGUI badgeText) CreateBadge(
            string name,
            RectTransform parent,
            string initialText,
            Color backgroundColor,
            Color textColor,
            float preferredWidth)
        {
            GameObject badgeObj = CreateUIObject(name, parent);
            Image bg = badgeObj.AddComponent<Image>();
            bg.color = backgroundColor;
            bg.raycastTarget = false;

            LayoutElement layoutElement = badgeObj.AddComponent<LayoutElement>();
            layoutElement.preferredWidth = preferredWidth;
            layoutElement.preferredHeight = 26f;

            GameObject textObj = CreateUIObject("Label", badgeObj.GetComponent<RectTransform>());
            RectTransform textRect = textObj.GetComponent<RectTransform>();
            StretchRect(textRect, 4f, 0f, -4f, 0f);

            TextMeshProUGUI tmp = textObj.AddComponent<TextMeshProUGUI>();
            tmp.text = initialText;
            tmp.fontSize = 15f;
            tmp.fontStyle = FontStyles.Bold;
            tmp.color = textColor;
            tmp.alignment = TextAlignmentOptions.Center;
            tmp.textWrappingMode = TextWrappingModes.NoWrap;
            tmp.overflowMode = TextOverflowModes.Ellipsis;
            tmp.raycastTarget = false;

            return (badgeObj, tmp);
        }

        private static void SetMaterialColor(Material material, Color color)
        {
            if (material.HasProperty(BaseColorId))
            {
                material.SetColor(BaseColorId, color);
            }

            if (material.HasProperty(ColorId))
            {
                material.SetColor(ColorId, color);
            }
        }

        private static Color ParseHexColor(string? hex, Color fallback)
        {
            if (string.IsNullOrWhiteSpace(hex))
            {
                return fallback;
            }

            string normalized = hex!.Trim();
            if (!normalized.StartsWith("#", StringComparison.Ordinal))
            {
                normalized = "#" + normalized;
            }

            return ColorUtility.TryParseHtmlString(normalized, out Color parsed) ? parsed : fallback;
        }

        private void CleanupGeneratedObjects()
        {
            _hatObjects.Clear();
            _characterOriginalMaterials.Clear();

            if (_logRoot != null)
            {
                Destroy(_logRoot);
                _logRoot = null;
            }

            if (_characterRoot != null)
            {
                Destroy(_characterRoot);
                _characterRoot = null;
            }

            if (_highlightRingObject != null)
            {
                Destroy(_highlightRingObject);
                _highlightRingObject = null;
            }

            if (_billboardTransform != null)
            {
                Destroy(_billboardTransform.gameObject);
                _billboardTransform = null;
            }

            for (int i = 0; i < _ownedMaterials.Count; i++)
            {
                if (_ownedMaterials[i] != null)
                {
                    Destroy(_ownedMaterials[i]);
                }
            }
            _ownedMaterials.Clear();

            for (int i = 0; i < _ownedMeshes.Count; i++)
            {
                if (_ownedMeshes[i] != null)
                {
                    Destroy(_ownedMeshes[i]);
                }
            }
            _ownedMeshes.Clear();

            _hatRoot = null;
            _silencerRoot = null;
            _shirtMaterial = null;
            _ghostMaterial = null;
            _highlightRingMaterial = null;
            _billboardPanelImage = null;
            _speakingBorderImage = null;
            _soundwaveRoot = null;
            _nameText = null;
            _roleText = null;
            _silencedBadgeObject = null;
            _silencedBadgeText = null;
            _voteBadgeObject = null;
            _voteBadgeText = null;
            _deadBadgeObject = null;
            _deadBadgeText = null;
            _isBuilt = false;
        }
    }
}
