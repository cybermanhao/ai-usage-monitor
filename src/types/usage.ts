import { Provider } from './api-key';

export interface UsageRecord {
  provider: Provider;
  date: string;
  tokens_input: number;
  tokens_output: number;
  tokens_cache_creation: number;
  tokens_cache_read: number;
  model: string;
}

export interface CostRecord {
  provider: Provider;
  date: string;
  cost_usd: number;
  model: string;
}

export interface CodingPlanRemain {
  total_balance: number;
  used_balance: number;
  remain_balance: number;
  total_credit: number;
  used_credit: number;
  remain_credit: number;
}

export type { Provider };
