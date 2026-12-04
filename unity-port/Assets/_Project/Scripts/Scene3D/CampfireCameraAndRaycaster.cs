#nullable enable

using System;
using UnityEngine;
using UnityEngine.EventSystems;
#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem;
#endif

namespace MaSoi3D.Scene3D
{
    public class CampfireCameraAndRaycaster : MonoBehaviour
    {
        private const float SleepCameraHeightY = 2.1f;
        private static readonly Vector3 SleepGroundLookTarget = new Vector3(0f, -1.5f, 0f);

        [Header("References")]
        [SerializeField] private Camera? targetCamera;
        [SerializeField] private CanvasGroup? sleepBlurOverlay;

        [Header("Orbit Settings")]
        [SerializeField] private Vector3 orbitCenter = new Vector3(0f, 1.0f, 0f);
        [SerializeField] private float minDistance = 6f;
        [SerializeField] private float maxDistance = 20f;
        [SerializeField] private float minPitchDeg = 18f;
        [SerializeField] private float maxPitchDeg = 75f;
        [SerializeField] private float defaultDistance = 12f;
        [SerializeField] private float defaultYawDeg = 0f;
        [SerializeField] private float defaultPitchDeg = 38f;

        [Header("Controls & Smoothing")]
        [SerializeField] private float orbitSensitivity = 0.25f;
        [SerializeField] private float zoomSensitivity = 2.5f;
        [SerializeField] private float cameraLerpSpeed = 6f;
        [SerializeField] private float sleepFadeSpeed = 4f;
        [SerializeField] private float clickDragThresholdPx = 8f;

        [Header("Raycasting")]
        [SerializeField] private LayerMask avatarLayerMask = ~0;
        [SerializeField] private float maxRaycastDistance = 100f;

        public event Action<string>? OnPlayerAvatarClicked;

        public bool IsSleeping { get; private set; }

        private float _yawDeg;
        private float _pitchDeg;
        private float _distance;

        private Vector3 _sleepSeatWorldPosition;

        private bool _isPointerDown;
        private bool _pointerStartedOverUi;
        private bool _isDraggingOrbit;
        private Vector2 _pointerDownPosition;
        private Vector2 _lastPointerPosition;

        private void Awake()
        {
            if (targetCamera == null)
            {
                targetCamera = GetComponent<Camera>();
                if (targetCamera == null)
                {
                    targetCamera = Camera.main;
                }
            }

            _yawDeg = defaultYawDeg;
            _pitchDeg = Mathf.Clamp(defaultPitchDeg, minPitchDeg, maxPitchDeg);
            _distance = Mathf.Clamp(defaultDistance, minDistance, maxDistance);

            if (targetCamera != null)
            {
                ComputeOverviewPose(out Vector3 overviewPos, out Quaternion overviewRot);
                targetCamera.transform.SetPositionAndRotation(overviewPos, overviewRot);
            }

            if (sleepBlurOverlay != null)
            {
                sleepBlurOverlay.alpha = 0f;
            }
        }

        public void SetSleeping(bool isSleeping, Vector3 seatWorldPosition)
        {
            IsSleeping = isSleeping;
            _sleepSeatWorldPosition = seatWorldPosition;

            if (isSleeping)
            {
                _isPointerDown = false;
                _isDraggingOrbit = false;
                _pointerStartedOverUi = false;
            }
        }

        private void Update()
        {
            if (targetCamera == null)
            {
                return;
            }

            if (!IsSleeping)
            {
                HandleOrbitZoomAndClickInput();
            }

            UpdateCameraPose(Time.deltaTime);
            UpdateSleepOverlay(Time.deltaTime);
        }

        private void HandleOrbitZoomAndClickInput()
        {
            if (!TryReadPointerInput(
                    out Vector2 pointerPosition,
                    out bool primaryDown,
                    out bool primaryHeld,
                    out bool primaryUp,
                    out bool secondaryDown,
                    out bool secondaryHeld,
                    out float scrollDelta))
            {
                return;
            }

            if (Mathf.Abs(scrollDelta) > Mathf.Epsilon && !IsPointerOverUi())
            {
                _distance = Mathf.Clamp(_distance - scrollDelta * zoomSensitivity, minDistance, maxDistance);
            }

            if (primaryDown || secondaryDown)
            {
                _pointerStartedOverUi = IsPointerOverUi();
                _isPointerDown = !_pointerStartedOverUi;
                _isDraggingOrbit = secondaryDown && !_pointerStartedOverUi;
                _pointerDownPosition = pointerPosition;
                _lastPointerPosition = pointerPosition;
            }

            if (_isPointerDown && (primaryHeld || secondaryHeld))
            {
                Vector2 frameDelta = pointerPosition - _lastPointerPosition;
                _lastPointerPosition = pointerPosition;

                if (!_isDraggingOrbit)
                {
                    float dragDistanceSq = (pointerPosition - _pointerDownPosition).sqrMagnitude;
                    if (dragDistanceSq >= clickDragThresholdPx * clickDragThresholdPx)
                    {
                        _isDraggingOrbit = true;
                    }
                }

                if (_isDraggingOrbit && frameDelta.sqrMagnitude > Mathf.Epsilon)
                {
                    _yawDeg += frameDelta.x * orbitSensitivity;
                    _pitchDeg = Mathf.Clamp(_pitchDeg - frameDelta.y * orbitSensitivity, minPitchDeg, maxPitchDeg);
                }
            }

            if (primaryUp)
            {
                bool shouldTriggerClick = _isPointerDown && !_isDraggingOrbit && !_pointerStartedOverUi && !IsPointerOverUi();
                if (shouldTriggerClick)
                {
                    TryRaycastPlayerAvatar(pointerPosition);
                }
            }

            if (!primaryHeld && !secondaryHeld)
            {
                _isPointerDown = false;
                _isDraggingOrbit = false;
                _pointerStartedOverUi = false;
            }
        }

        private bool TryReadPointerInput(
            out Vector2 pointerPosition,
            out bool primaryDown,
            out bool primaryHeld,
            out bool primaryUp,
            out bool secondaryDown,
            out bool secondaryHeld,
            out float scrollDelta)
        {
#if ENABLE_INPUT_SYSTEM
            Mouse? mouse = Mouse.current;
            if (mouse == null)
            {
                pointerPosition = Vector2.zero;
                primaryDown = false;
                primaryHeld = false;
                primaryUp = false;
                secondaryDown = false;
                secondaryHeld = false;
                scrollDelta = 0f;
                return false;
            }

            pointerPosition = mouse.position.ReadValue();
            primaryDown = mouse.leftButton.wasPressedThisFrame;
            primaryHeld = mouse.leftButton.isPressed;
            primaryUp = mouse.leftButton.wasReleasedThisFrame;
            secondaryDown = mouse.rightButton.wasPressedThisFrame;
            secondaryHeld = mouse.rightButton.isPressed;
            scrollDelta = mouse.scroll.ReadValue().y / 120f;
            return true;
#else
            Vector3 mousePos = Input.mousePosition;
            pointerPosition = new Vector2(mousePos.x, mousePos.y);
            primaryDown = Input.GetMouseButtonDown(0);
            primaryHeld = Input.GetMouseButton(0);
            primaryUp = Input.GetMouseButtonUp(0);
            secondaryDown = Input.GetMouseButtonDown(1);
            secondaryHeld = Input.GetMouseButton(1);
            scrollDelta = Input.mouseScrollDelta.y;
            return true;
#endif
        }

        private void TryRaycastPlayerAvatar(Vector2 screenPosition)
        {
            if (targetCamera == null || IsPointerOverUi())
            {
                return;
            }

            Ray ray = targetCamera.ScreenPointToRay(new Vector3(screenPosition.x, screenPosition.y, 0f));
            if (!Physics.Raycast(ray, out RaycastHit hit, maxRaycastDistance, avatarLayerMask, QueryTriggerInteraction.Collide))
            {
                return;
            }

            PlayerAvatar3DController? avatar = hit.collider.GetComponentInParent<PlayerAvatar3DController>();
            if (avatar != null && !string.IsNullOrEmpty(avatar.PlayerId))
            {
                OnPlayerAvatarClicked?.Invoke(avatar.PlayerId);
            }
        }

        private void UpdateCameraPose(float deltaTime)
        {
            if (targetCamera == null)
            {
                return;
            }

            Vector3 desiredPosition;
            Quaternion desiredRotation;

            if (IsSleeping)
            {
                ComputeSleepPose(out desiredPosition, out desiredRotation);
            }
            else
            {
                ComputeOverviewPose(out desiredPosition, out desiredRotation);
            }

            float lerpFactor = 1f - Mathf.Exp(-cameraLerpSpeed * deltaTime);
            Transform camTransform = targetCamera.transform;
            camTransform.position = Vector3.Lerp(camTransform.position, desiredPosition, lerpFactor);
            camTransform.rotation = Quaternion.Slerp(camTransform.rotation, desiredRotation, lerpFactor);
        }

        private void ComputeOverviewPose(out Vector3 position, out Quaternion rotation)
        {
            Quaternion orbitRotation = Quaternion.Euler(_pitchDeg, _yawDeg, 0f);
            position = orbitCenter - (orbitRotation * Vector3.forward) * _distance;

            Vector3 lookDirection = orbitCenter - position;
            rotation = lookDirection.sqrMagnitude > 0.0001f
                ? Quaternion.LookRotation(lookDirection.normalized, Vector3.up)
                : orbitRotation;
        }

        private void ComputeSleepPose(out Vector3 position, out Quaternion rotation)
        {
            position = new Vector3(_sleepSeatWorldPosition.x, SleepCameraHeightY, _sleepSeatWorldPosition.z);

            Vector3 lookDirection = SleepGroundLookTarget - position;
            if (lookDirection.sqrMagnitude < 0.0001f)
            {
                rotation = Quaternion.Euler(75f, 0f, 0f);
                return;
            }

            Vector3 normalizedDir = lookDirection.normalized;
            Vector3 upVector = Mathf.Abs(Vector3.Dot(normalizedDir, Vector3.up)) > 0.99f
                ? Vector3.forward
                : Vector3.up;
            rotation = Quaternion.LookRotation(normalizedDir, upVector);
        }

        private void UpdateSleepOverlay(float deltaTime)
        {
            if (sleepBlurOverlay == null)
            {
                return;
            }

            float targetAlpha = IsSleeping ? 1f : 0f;
            float nextAlpha = Mathf.MoveTowards(sleepBlurOverlay.alpha, targetAlpha, sleepFadeSpeed * deltaTime);
            sleepBlurOverlay.alpha = nextAlpha;
        }

        private static bool IsPointerOverUi()
        {
            return EventSystem.current != null && EventSystem.current.IsPointerOverGameObject();
        }
    }
}
