/** Port of RuleBasedPolicy from src/lifestyle_rl/agents/baselines.py. */
import { StepInfo } from "./env";

export class RuleBasedPolicy {
  constructor(
    private readonly adherenceFloor = 0.55,
    private readonly recoveryFloor = 0.5,
    private readonly sleepFloorH = 7.0,
  ) {}

  act(_obs: Float32Array, info: Partial<StepInfo>): number {
    const adherence = info.adherenceScore ?? 1.0;
    const recovery = info.recoveryScore ?? 1.0;
    const sleepH = info.sleepHours ?? 7.5;
    const trend = info.weightTrend7d ?? 0.0;
    if (adherence < this.adherenceFloor) return 0; // maintain
    if (recovery < this.recoveryFloor) return 4; // recover
    if (sleepH < this.sleepFloorH) return 5; // more sleep
    if (trend > 0.3) return 1;
    if (trend < -0.3) return 2;
    return 0;
  }
}
