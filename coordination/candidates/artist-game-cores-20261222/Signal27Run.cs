using System;
namespace Sosayon.Signal27 {
    public enum PulseResult { Ignored, EarlyOrLate, RelayLit, ShowLive, TimedOut }
    public sealed class Signal27Run {
        public const long DurationMs = 45000;
        public const long PeriodMs = 2000;
        public const int RelayCount = 3;
        private static readonly long[] PhaseMs = { 0, 500, 1250 };
        private readonly long tolerance;
        private int mask;
        private long last = -1;
        public int Mistakes { get; private set; }
        public bool Won { get; private set; }
        public bool Expired { get; private set; }
        public Signal27Run(bool wideWindow = false) { tolerance = wideWindow ? 260 : 140; }
        public bool IsLit(int relay) { return relay >= 0 && relay < RelayCount && (mask & (1 << relay)) != 0; }
        public long DistanceToPulseMs(int relay, long elapsedMs) {
            if (relay < 0 || relay >= RelayCount || elapsedMs < 0) return -1;
            long delta = Math.Abs(elapsedMs % PeriodMs - PhaseMs[relay]);
            return Math.Min(delta, PeriodMs - delta);
        }
        private bool Advance(long elapsedMs) {
            if (elapsedMs < 0 || elapsedMs < last || Won || Expired) return false;
            last = elapsedMs;
            if (elapsedMs >= DurationMs) { Expired = true; return false; }
            return true;
        }
        public void Tick(long elapsedMs) { Advance(elapsedMs); }
        public PulseResult Pulse(int relay, long elapsedMs) {
            if (relay < 0 || relay >= RelayCount) return PulseResult.Ignored;
            bool wasExpired = Expired;
            if (!Advance(elapsedMs)) return Expired && !wasExpired ? PulseResult.TimedOut : PulseResult.Ignored;
            if (IsLit(relay)) return PulseResult.Ignored;
            if (DistanceToPulseMs(relay, elapsedMs) > tolerance) { Mistakes++; return PulseResult.EarlyOrLate; }
            mask |= 1 << relay;
            Won = mask == (1 << RelayCount) - 1;
            return Won ? PulseResult.ShowLive : PulseResult.RelayLit;
        }
    }
}