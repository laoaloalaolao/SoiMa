using System;
using Unity.Collections;
using Unity.Netcode;
using MaSoi3D.Core;

namespace MaSoi3D.Networking
{
    public enum NetworkTransportMode
    {
        Relay,
        Lan
    }

    public enum ChatChannelKind
    {
        Public,
        Werewolf,
        Ghost,
        System
    }

    public struct NetworkVoiceRoutingPayload : INetworkSerializable
    {
        public FixedString64Bytes PlayerId;
        public VoiceChannelKind TransmitChannel;
        public bool ListenMain;
        public bool ListenWolf;
        public bool ListenGhost;
        public bool ForceMuted;
        public FixedString128Bytes Reason;

        public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
        {
            serializer.SerializeValue(ref PlayerId);

            int transmitChannel = (int)TransmitChannel;
            serializer.SerializeValue(ref transmitChannel);
            if (serializer.IsReader)
            {
                TransmitChannel = (VoiceChannelKind)transmitChannel;
            }

            serializer.SerializeValue(ref ListenMain);
            serializer.SerializeValue(ref ListenWolf);
            serializer.SerializeValue(ref ListenGhost);
            serializer.SerializeValue(ref ForceMuted);
            serializer.SerializeValue(ref Reason);
        }

        public static NetworkVoiceRoutingPayload FromDirective(VoiceRoutingDirective d)
        {
            var payload = new NetworkVoiceRoutingPayload();
            if (ReferenceEquals(d, null))
            {
                return payload;
            }

            payload.PlayerId.CopyFromTruncated(d.PlayerId ?? string.Empty);
            payload.TransmitChannel = d.TransmitChannel;
            payload.ListenMain = d.ListenMain;
            payload.ListenWolf = d.ListenWolf;
            payload.ListenGhost = d.ListenGhost;
            payload.ForceMuted = d.ForceMuted;
            payload.Reason.CopyFromTruncated(d.Reason ?? string.Empty);
            return payload;
        }
    }

    public struct NetworkChatPayload : INetworkSerializable
    {
        public ChatChannelKind Channel;
        public FixedString64Bytes SenderId;
        public FixedString64Bytes SenderName;
        public FixedString512Bytes Text;
        public long TimestampUnixMs;

        public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
        {
            int channel = (int)Channel;
            serializer.SerializeValue(ref channel);
            if (serializer.IsReader)
            {
                Channel = (ChatChannelKind)channel;
            }

            serializer.SerializeValue(ref SenderId);
            serializer.SerializeValue(ref SenderName);
            serializer.SerializeValue(ref Text);
            serializer.SerializeValue(ref TimestampUnixMs);
        }
    }

    public struct NetworkAppearancePayload : INetworkSerializable
    {
        public FixedString32Bytes ShirtColor;
        public HatStyle HatStyle;
        public FixedString32Bytes HatColor;

        public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
        {
            serializer.SerializeValue(ref ShirtColor);

            int hatStyle = (int)HatStyle;
            serializer.SerializeValue(ref hatStyle);
            if (serializer.IsReader)
            {
                HatStyle = (HatStyle)hatStyle;
            }

            serializer.SerializeValue(ref HatColor);
        }

        public static NetworkAppearancePayload FromModel(PlayerAppearance a)
        {
            var payload = new NetworkAppearancePayload();
            if (ReferenceEquals(a, null))
            {
                return payload;
            }

            payload.ShirtColor.CopyFromTruncated(a.ShirtColor ?? string.Empty);
            payload.HatStyle = a.HatStyle;
            payload.HatColor.CopyFromTruncated(a.HatColor ?? string.Empty);
            return payload;
        }

        public PlayerAppearance ToModel()
        {
            return new PlayerAppearance
            {
                ShirtColor = ShirtColor.ToString(),
                HatStyle = HatStyle,
                HatColor = HatColor.ToString()
            };
        }
    }

    public struct NetworkHunterShotPayload : INetworkSerializable
    {
        public FixedString64Bytes HunterId;
        public FixedString64Bytes TargetId;
        public long TriggeredAtUnixMs;

        public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
        {
            serializer.SerializeValue(ref HunterId);
            serializer.SerializeValue(ref TargetId);
            serializer.SerializeValue(ref TriggeredAtUnixMs);
        }
    }

    public struct NetworkSeerResultPayload : INetworkSerializable
    {
        public int DayNumber;
        public FixedString64Bytes TargetId;
        public FixedString64Bytes TargetName;
        public bool IsWerewolf;

        public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
        {
            serializer.SerializeValue(ref DayNumber);
            serializer.SerializeValue(ref TargetId);
            serializer.SerializeValue(ref TargetName);
            serializer.SerializeValue(ref IsWerewolf);
        }
    }

    public struct NetworkWolfSeerResultPayload : INetworkSerializable
    {
        public int DayNumber;
        public FixedString64Bytes TargetId;
        public FixedString64Bytes TargetName;
        public RoleId Role;
        public FixedString64Bytes RoleName;

        public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
        {
            serializer.SerializeValue(ref DayNumber);
            serializer.SerializeValue(ref TargetId);
            serializer.SerializeValue(ref TargetName);

            int role = (int)Role;
            serializer.SerializeValue(ref role);
            if (serializer.IsReader)
            {
                Role = (RoleId)role;
            }

            serializer.SerializeValue(ref RoleName);
        }
    }

    [Serializable]
    public class LanRoomBroadcastInfo
    {
        public string RoomCode = string.Empty;
        public string HostName = string.Empty;
        public string HostIp = string.Empty;
        public ushort Port = 7777;
        public int CurrentPlayers;
        public int MaxPlayers = 20;
        public DateTime LastSeenUtc;
    }
}
