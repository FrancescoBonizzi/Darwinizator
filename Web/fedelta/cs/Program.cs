using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Darwinizator;
using Darwinizator.Domain;

// Scrive lo stato della simulazione C# a ogni passo, nel formato di Web/fedelta/stato.ts.
// Uso: dotnet run -- <seme> <passi> <file di uscita>
var seme = uint.Parse(args[0]);
var passi = int.Parse(args[1]);
Darwinizator.Random.Seme = seme;

var simulatore = new Simulator(500, 500, TimeSpan.FromSeconds(1));
// Il passo fisso di MonoGame (Game.TargetElapsedTime). FromSeconds(1.0 / 60) darebbe 166666 tick.
var passo = TimeSpan.FromTicks(166667);
var giaVisti = new HashSet<Animal>();
var vegetaliPrima = -1;
using var uscita = new StreamWriter(args[2]);

static string B(float x) => BitConverter.SingleToInt32Bits(x).ToString("X8");

for (int p = 1; p <= passi; ++p)
{
    simulatore.Update(passo);
    var riga = new System.Text.StringBuilder();
    riga.Append(p);
    riga.Append($"|C{simulatore.TotalBornCarnivorousNumber},{simulatore.TotalDeadCarnivorousNumber}");
    riga.Append($"|E{simulatore.TotalBornHerbivoreNumber},{simulatore.TotalDeadHerbivoreNumber}");
    foreach (var specie in simulatore.Population)
    {
        foreach (var a in specie.Value)
        {
            riga.Append($"|{a.Name},{B(a.Mass.PosX)},{B(a.Mass.PosY)},{B(a.Energy)},{B(a.Age)},{B(a.NextAgeCanReproduce)}");
            if (giaVisti.Add(a))
            {
                riga.Append($"+{a.GenerationAge},{(a.Gender == Gender.Male ? "M" : "F")},{B(a.Lifetime)},{B(a.MovementSpeed)},{B(a.SeeDistance)},{B(a.AttackPower)},{B(a.DefensePower)},{B(a.IntervalBetweenReproductions)},{B(a.MaximumEnergy)},{B(a.EnergyAmountToSearchForFood)},{B(a.EnergyGainForEating)},{a.Father?.Name ?? "-"},{a.Mother?.Name ?? "-"}");
            }
        }
    }
    riga.Append($"|V{simulatore.Vegetables.Count}");
    if (p % 60 == 0 || simulatore.Vegetables.Count != vegetaliPrima)
    {
        foreach (var v in simulatore.Vegetables)
            riga.Append($";{B(v.Mass.PosX)},{B(v.Mass.PosY)},{B(v.Age)}");
    }
    vegetaliPrima = simulatore.Vegetables.Count;
    uscita.WriteLine(riga.ToString());
}
