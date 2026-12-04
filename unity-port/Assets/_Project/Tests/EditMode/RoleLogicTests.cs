using System;
using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using MaSoi3D.Core;

namespace MaSoi3D.Tests.EditMode
{
    [TestFixture]
    public class RoleLogicTests
    {
        private static GameStateMachine CreateTestGame(params RoleId[] roles)
        {
            var gsm = new GameStateMachine("TEST01", "p0", "Player 0", 0, null, fastTestMode: true);
            for (int i = 1; i < roles.Length; i++)
            {
                gsm.AddPlayer($"p{i}", $"Player {i}", (ulong)i);
            }

            var settings = GameConstants.CreateDefaultSettings();
            settings.SetupMode = SetupMode.Manual;
            settings.RoleCounts = GameConstants.CreateEmptyRoleCounts();
            foreach (var r in roles) settings.RoleCounts[r] += 1;

            gsm.UpdateSettings("p0", settings);
            gsm.StartGame("p0");

            for (int i = 0; i < roles.Length; i++)
            {
                var p = gsm.Room.Players[i];
                p.Role = roles[i];
                p.IsAlive = true;
                p.TurnedWerewolf = false;
                p.ElderLives = 2;
                p.HasAlphaCurse = true;
            }

            return gsm;
        }

        [Test]
        public void WerewolfBitesCursed_SurvivesAndTurnsWerewolf_UpdatesSeerAndWolfPack()
        {
            var gsm = CreateTestGame(RoleId.Werewolf, RoleId.Cursed, RoleId.Seer, RoleId.Villager, RoleId.Villager);
            var seerResults = new List<SeerResult>();
            gsm.OnSeerResult += (_, res) => seerResults.Add(res);

            var wolf = gsm.Room.Players[0];
            var cursed = gsm.Room.Players[1];
            var seer = gsm.Room.Players[2];

            gsm.StartNight();
            Assert.AreEqual(GamePhase.NightWerewolf, gsm.Room.Phase);
            Assert.IsFalse(RoleRegistry.IsWolfPackMember(cursed));

            gsm.HandleWerewolfVote(wolf.Id, cursed.Id);
            Assert.AreEqual(GamePhase.NightSeer, gsm.Room.Phase);

            gsm.HandleSeerInspect(seer.Id, cursed.Id);
            Assert.AreEqual(1, seerResults.Count);
            Assert.IsFalse(seerResults[0].IsWerewolf);

            Assert.AreEqual(GamePhase.MorningAnnouncement, gsm.Room.Phase);
            Assert.IsTrue(cursed.IsAlive);
            Assert.IsTrue(cursed.TurnedWerewolf);
            Assert.IsTrue(RoleRegistry.IsWolfPackMember(cursed));
            Assert.AreEqual(Faction.Werewolf, RoleRegistry.GetEffectiveFaction(cursed));

            gsm.Room.DayNumber = 2;
            gsm.StartNight();
            Assert.AreEqual(GamePhase.NightWerewolf, gsm.Room.Phase);
            gsm.HandleWerewolfVote(wolf.Id, gsm.Room.Players[3].Id);
            gsm.HandleWerewolfVote(cursed.Id, gsm.Room.Players[3].Id);
            Assert.AreEqual(GamePhase.NightSeer, gsm.Room.Phase);

            gsm.HandleSeerInspect(seer.Id, cursed.Id);
            Assert.AreEqual(2, seerResults.Count);
            Assert.IsTrue(seerResults[1].IsWerewolf);
        }

        [Test]
        public void HunterLynched_PausesInHunterShot_ShootsLover_CascadesHeartbreak()
        {
            var gsm = CreateTestGame(RoleId.Cupid, RoleId.Hunter, RoleId.Werewolf, RoleId.Villager, RoleId.Villager, RoleId.Villager);
            var cupid = gsm.Room.Players[0];
            var hunter = gsm.Room.Players[1];
            var loverA = gsm.Room.Players[3];
            var loverB = gsm.Room.Players[4];

            gsm.StartNight();
            Assert.AreEqual(GamePhase.NightCupid, gsm.Room.Phase);
            gsm.HandleCupidLink(cupid.Id, new List<string> { loverA.Id, loverB.Id });
            Assert.IsNotNull(gsm.Room.Lovers);

            gsm.StartDayVoting();
            foreach (var p in gsm.Room.Players)
            {
                gsm.HandleDayVote(p.Id, p.Id == hunter.Id ? "SKIP" : hunter.Id);
            }

            Assert.AreEqual(GamePhase.HunterShot, gsm.Room.Phase);
            Assert.IsFalse(hunter.IsAlive);
            Assert.IsTrue(loverA.IsAlive);
            Assert.IsTrue(loverB.IsAlive);

            gsm.HandleHunterShot(hunter.Id, loverA.Id);

            Assert.IsFalse(loverA.IsAlive);
            Assert.IsFalse(loverB.IsAlive);
            Assert.AreEqual(loverA.Id, gsm.Room.ActiveHunterShotEffect?.TargetId);
            Assert.AreEqual(GamePhase.VoteResult, gsm.Room.Phase);
        }

        [Test]
        public void TannerLynched_WinsImmediately_NightKillDoesNotWin()
        {
            var gsm1 = CreateTestGame(RoleId.Tanner, RoleId.Werewolf, RoleId.Villager, RoleId.Villager, RoleId.Villager);
            var tanner1 = gsm1.Room.Players[0];
            gsm1.StartDayVoting();
            foreach (var p in gsm1.Room.Players)
            {
                gsm1.HandleDayVote(p.Id, p.Id == tanner1.Id ? "SKIP" : tanner1.Id);
            }

            Assert.IsFalse(tanner1.IsAlive);
            Assert.AreEqual(GamePhase.GameOver, gsm1.Room.Phase);
            Assert.AreEqual(Faction.Neutral, gsm1.Room.Winner?.Faction);
            Assert.IsTrue(gsm1.Room.Winner?.WinnerIds.Contains(tanner1.Id));

            var gsm2 = CreateTestGame(RoleId.Tanner, RoleId.Werewolf, RoleId.Villager, RoleId.Villager, RoleId.Villager);
            var tanner2 = gsm2.Room.Players[0];
            var wolf2 = gsm2.Room.Players[1];
            gsm2.StartNight();
            gsm2.HandleWerewolfVote(wolf2.Id, tanner2.Id);

            Assert.IsFalse(tanner2.IsAlive);
            Assert.IsNull(gsm2.Room.TannerWinnerId);
            Assert.AreEqual(GamePhase.MorningAnnouncement, gsm2.Room.Phase);
        }

        [Test]
        public void Elder_SurvivesFirstWolfBite_AndDisablesVillagerPowersWhenLynched()
        {
            var gsm = CreateTestGame(RoleId.Werewolf, RoleId.Elder, RoleId.Bodyguard, RoleId.Villager, RoleId.Villager);
            var wolf = gsm.Room.Players[0];
            var elder = gsm.Room.Players[1];
            var bg = gsm.Room.Players[2];

            gsm.StartNight();
            gsm.HandleBodyguardProtect(bg.Id, bg.Id);
            gsm.HandleWerewolfVote(wolf.Id, elder.Id);

            Assert.IsTrue(elder.IsAlive);
            Assert.AreEqual(1, elder.ElderLives);

            gsm.StartDayVoting();
            foreach (var p in gsm.Room.Players)
            {
                gsm.HandleDayVote(p.Id, p.Id == elder.Id ? "SKIP" : elder.Id);
            }

            Assert.IsFalse(elder.IsAlive);
            Assert.AreEqual(2, gsm.Room.VillagerPowersDisabledFromNight);
            gsm.Room.DayNumber = 2;
            Assert.IsTrue(RoleRegistry.AreVillagerPowersDisabled(gsm.Room));
        }

        [Test]
        public void RuleModifiers_WitchAndBodyguardEnforced()
        {
            var gsm = CreateTestGame(RoleId.Bodyguard, RoleId.Werewolf, RoleId.Witch, RoleId.Villager, RoleId.Villager);
            gsm.Room.Settings.Rules.BodyguardCanSelfProtect = false;
            gsm.Room.Settings.Rules.WitchCanUseBothPotionsSameNight = false;

            var bg = gsm.Room.Players[0];
            var wolf = gsm.Room.Players[1];
            var witch = gsm.Room.Players[2];
            var v1 = gsm.Room.Players[3];
            var v2 = gsm.Room.Players[4];

            gsm.StartNight();
            Assert.Throws<InvalidOperationException>(() => gsm.HandleBodyguardProtect(bg.Id, bg.Id));
            gsm.HandleBodyguardProtect(bg.Id, v2.Id);
            gsm.HandleWerewolfVote(wolf.Id, v1.Id);

            Assert.AreEqual(GamePhase.NightWitch, gsm.Room.Phase);
            Assert.Throws<InvalidOperationException>(() => gsm.HandleWitchAction(witch.Id, save: true, saveTargetId: v1.Id, poisonTargetId: v2.Id));
        }

        [Test]
        public void WinPriority_MixedFactionLoversBeatWerewolves()
        {
            var gsm = CreateTestGame(RoleId.Werewolf, RoleId.Villager, RoleId.Villager, RoleId.Villager, RoleId.Villager);
            gsm.Room.Lovers = new[] { gsm.Room.Players[0].Id, gsm.Room.Players[1].Id };
            gsm.Room.Players[2].IsAlive = false;
            gsm.Room.Players[3].IsAlive = false;
            gsm.Room.Players[4].IsAlive = false;

            var winner = RoleRegistry.EvaluateWinCondition(gsm.Room);
            Assert.IsNotNull(winner);
            Assert.AreEqual(Faction.Lovers, winner!.Faction);
        }

        [Test]
        public void VoiceRouting_EnforcesLobbyDaySilencedNightWolfAndGhostChannels()
        {
            var gsm = CreateTestGame(RoleId.Werewolf, RoleId.Cursed, RoleId.Villager, RoleId.Villager, RoleId.Villager);
            var wolf = gsm.Room.Players[0];
            var cursed = gsm.Room.Players[1];
            var villager = gsm.Room.Players[2];

            // Day Silenced
            gsm.Room.Phase = GamePhase.DayDiscussion;
            gsm.Room.SilencedPlayerId = villager.Id;
            var silencedRoute = RoleRegistry.ComputeVoiceRouting(gsm.Room, villager);
            Assert.AreEqual(VoiceChannelKind.None, silencedRoute.TransmitChannel);
            Assert.IsTrue(silencedRoute.ForceMuted);
            Assert.IsTrue(silencedRoute.ListenChannels.Contains(VoiceChannelKind.MainChannel));

            // Night WolfChannel (including Turned Cursed)
            cursed.TurnedWerewolf = true;
            gsm.Room.Phase = GamePhase.NightWerewolf;
            var wolfRoute = RoleRegistry.ComputeVoiceRouting(gsm.Room, wolf);
            var cursedRoute = RoleRegistry.ComputeVoiceRouting(gsm.Room, cursed);
            var villagerNightRoute = RoleRegistry.ComputeVoiceRouting(gsm.Room, villager);
            Assert.AreEqual(VoiceChannelKind.WolfChannel, wolfRoute.TransmitChannel);
            Assert.AreEqual(VoiceChannelKind.WolfChannel, cursedRoute.TransmitChannel);
            Assert.AreEqual(VoiceChannelKind.None, villagerNightRoute.TransmitChannel);
            Assert.IsTrue(villagerNightRoute.ForceMuted);

            // Dead GhostChannel still listens to MainChannel
            villager.IsAlive = false;
            var ghostRoute = RoleRegistry.ComputeVoiceRouting(gsm.Room, villager);
            Assert.AreEqual(VoiceChannelKind.GhostChannel, ghostRoute.TransmitChannel);
            Assert.IsTrue(ghostRoute.ListenChannels.Contains(VoiceChannelKind.GhostChannel));
            Assert.IsTrue(ghostRoute.ListenChannels.Contains(VoiceChannelKind.MainChannel));
        }
    }
}
