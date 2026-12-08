using System.Diagnostics;
using System.Runtime.CompilerServices;

namespace Darwinizator
{
    // Sostituisce System.Random nei sorgenti del nucleo C#, compilati qui senza modificarli: la ricerca dei
    // nomi preferisce un tipo del namespace che racchiude il codice a quello importato con `using System`.
    // Stesso algoritmo (mulberry32) e stessi flussi di Web/src/simulazione/casualita.ts.
    public class Random
    {
        public static uint Seme;
        private uint _stato;

        // NoInlining: se il JIT portasse il costruttore dentro il chiamante, il frame 1 non sarebbe più il .cctor.
        [MethodImpl(MethodImplOptions.NoInlining)]
        public Random()
        {
            // Il chiamante è il costruttore statico della classe che possiede il campo `_random`.
            var proprietario = new StackFrame(1).GetMethod().DeclaringType.Name;
            _stato = SemeDelFlusso(Seme, proprietario);
        }

        public static uint SemeDelFlusso(uint seme, string flusso)
        {
            uint indice = flusso switch
            {
                "Generator" => 1u,
                "Evolutionator" => 2u,
                "Evaluator" => 3u,
                _ => throw new System.Exception($"Flusso sconosciuto: {flusso}")
            };
            return unchecked(seme + indice * 0x9E3779B9u);
        }

        private uint ProssimoUint()
        {
            unchecked
            {
                _stato += 0x6D2B79F5u;
                uint t = _stato;
                t = (t ^ (t >> 15)) * (t | 1u);
                t ^= t + (t ^ (t >> 7)) * (t | 61u);
                return t ^ (t >> 14);
            }
        }

        public double NextDouble() => ProssimoUint() / 4294967296.0;

        public int Next(int minValue, int maxValue)
            => minValue + (int)System.Math.Floor(NextDouble() * (maxValue - minValue));
    }
}
