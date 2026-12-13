import { LiveCricketMatch, LiveMatchFilter } from '../types';

export interface LiveCricketResponse {
  matches: LiveCricketMatch[];
  provider: 'copyright-free-disabled';
  filter: LiveMatchFilter;
  keyConfigured: boolean;
}

/**
 * Copyrighted broadcast cricket feeds (ICC, IPL, Cricket Australia, Sports Tak)
 * have been removed so DarshanDhana stays 100% copyright-free.
 */
export async function fetchLiveCricketMatches(params?: {
  filter?: LiveMatchFilter;
  q?: string;
  force?: boolean;
}): Promise<LiveCricketResponse> {
  return {
    matches: [],
    provider: 'copyright-free-disabled',
    filter: params?.filter ?? 'all',
    keyConfigured: false,
  };
}
