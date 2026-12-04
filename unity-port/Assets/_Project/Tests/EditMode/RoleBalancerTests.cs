using System;
using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using MaSoi3D.Core;

namespace MaSoi3D.Tests.EditMode
{
    [TestFixture]
    public class RoleBalancerTests
    {
        [Test]
        public void BalanceRoles_AllPlayerCounts5To16_AllStyles_ValidAndUnder10ms()
        {
            var styles = new[] { AutoStyle.Basic, AutoStyle.Tactical, AutoStyle.Chaos };

            for (int n = 5; n <= 16; n++)
            {
                int minWolves = Math.Max(1, n / 4);
                int maxWolves = n / 3;
                int maxNeutrals = n < 10 ? 1 : 2;

                foreach (var style in styles)
                {
                    var result = RoleBalancer.BalanceRoles(new BalanceOptions
                    {
                        PlayerCount = n,
                        Mode = SetupMode.Auto,
                        Style = style
                    });

                    Assert.AreEqual(n, result.Evaluation.TotalSlots, $"Slot count mismatch for N={n}, style={style}");
                    Assert.GreaterOrEqual(result.Evaluation.FactionCounts.Werewolf, minWolves);
                    Assert.LessOrEqual(result.Evaluation.FactionCounts.Werewolf, maxWolves);
                    Assert.LessOrEqual(result.Evaluation.FactionCounts.Neutral, maxNeutrals);
                    Assert.IsTrue(result.Evaluation.IsValidToStart);
                    Assert.Less(result.ElapsedMs, 10.0, $"Balancer took {result.ElapsedMs}ms for N={n}");
                }
            }
        }

        [Test]
        public void BalanceRoles_EdgeCase_PinnedAlphaWolfAndWolfSeer_5To16_AlwaysValidNoHang()
        {
            for (int n = 5; n <= 16; n++)
            {
                var result = RoleBalancer.BalanceRoles(new BalanceOptions
                {
                    PlayerCount = n,
                    Mode = SetupMode.Hybrid,
                    Style = AutoStyle.Chaos,
                    PinnedRoles = new List<RoleId> { RoleId.AlphaWolf, RoleId.WolfSeer }
                });

                Assert.AreEqual(n, result.Evaluation.TotalSlots);
                Assert.AreEqual(1, result.RoleCounts[RoleId.AlphaWolf]);
                Assert.AreEqual(1, result.RoleCounts[RoleId.WolfSeer]);
                Assert.GreaterOrEqual(result.Evaluation.FactionCounts.Werewolf, 2);
                Assert.IsTrue(result.Evaluation.IsValidToStart);
                Assert.Less(result.ElapsedMs, 10.0);
            }
        }

        [Test]
        public void BalanceRoles_Reroll_AvoidsPreviousDeckSignature()
        {
            var first = RoleBalancer.BalanceRoles(new BalanceOptions
            {
                PlayerCount = 10,
                Mode = SetupMode.Auto,
                Style = AutoStyle.Tactical
            });

            var second = RoleBalancer.BalanceRoles(new BalanceOptions
            {
                PlayerCount = 10,
                Mode = SetupMode.Auto,
                Style = AutoStyle.Tactical,
                PreviousSignature = first.Signature
            });

            Assert.AreEqual(10, second.Evaluation.TotalSlots);
            Assert.AreNotEqual(first.Signature, second.Signature);
        }

        [Test]
        public void PresetsAndExportImport_RoundTripJsonAndShortCode()
        {
            var p6 = RoleBalancer.GetPresetConfig(PresetId.Basic6, 6);
            var p9 = RoleBalancer.GetPresetConfig(PresetId.Advanced9, 9);
            var p12 = RoleBalancer.GetPresetConfig(PresetId.Chaos12, 12);

            Assert.AreEqual(6, p6.RoleCounts.Values.Sum());
            Assert.AreEqual(9, p9.RoleCounts.Values.Sum());
            Assert.AreEqual(12, p12.RoleCounts.Values.Sum());

            var settings = GameConstants.CreateDefaultSettings();
            var exported = RoleBalancer.ExportSetupConfig(settings);
            Assert.IsTrue(exported.Code.StartsWith("MS3D-"));

            var fromCode = RoleBalancer.ImportSetupConfig(exported.Code);
            var fromJson = RoleBalancer.ImportSetupConfig(exported.Json);

            Assert.AreEqual(settings.SetupMode, fromCode.SetupMode);
            Assert.AreEqual(settings.Rules.SerialKillerImmuneToWolf, fromJson.Rules.SerialKillerImmuneToWolf);
        }
    }
}
