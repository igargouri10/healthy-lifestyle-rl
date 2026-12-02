export type Policy = "ppo" | "rule";

export interface ReplayState {
  policy: Policy;
  day: number;
}

export type ReplayAction = { type: "switch"; policy: Policy } | { type: "seek"; day: number };

const LAST_DAY = 59;

export function replayReducer(state: ReplayState, action: ReplayAction): ReplayState {
  switch (action.type) {
    case "switch":
      return { ...state, policy: action.policy };
    case "seek":
      return { ...state, day: Math.min(Math.max(Math.trunc(action.day), 0), LAST_DAY) };
  }
}
