export type Ear = "left" | "right";
export type Source = "on_device" | "in_cloud";

/** What the person told us, as guideline fields. Filled by Gemini Nano from their own words, or by hand. */
export interface Fields {
  hearing_change: "sudden" | "gradual" | "none" | "unsure";
  /** How long ago the change started, in hours. null when unknown. */
  hours_since_onset: number | null;
  affected_ear: "left" | "right" | "both" | "unsure";
  vertigo: boolean;
  tinnitus: boolean;
  ear_fullness: boolean;
  ear_pain: boolean;
  discharge: boolean;
  recent_cold: boolean;
  recent_flight: boolean;
  recent_swimming: boolean;
  loud_noise: boolean;
  head_injury: boolean;
  /** Face droop, weakness, numbness, slurred speech, sudden severe headache, double vision, confusion. */
  neuro_red_flags: boolean;
  red_flag_details: string;
}

export const EMPTY_FIELDS: Fields = {
  hearing_change: "unsure",
  hours_since_onset: null,
  affected_ear: "unsure",
  vertigo: false,
  tinnitus: false,
  ear_fullness: false,
  ear_pain: false,
  discharge: false,
  recent_cold: false,
  recent_flight: false,
  recent_swimming: false,
  loud_noise: false,
  head_injury: false,
  neuro_red_flags: false,
  red_flag_details: "",
};

export const FREQS = [500, 1000, 2000, 4000] as const;
export type Freq = (typeof FREQS)[number];

/** Relative thresholds in dB below the comfortable reference level the person set (more negative = better hearing). */
export type Thresholds = Record<Ear, Partial<Record<Freq, number>>>;

export type Weber = "left" | "right" | "middle" | "unsure" | "skipped";

export interface TestRecord {
  id: string;
  at: number;
  fields: Fields;
  thresholds: Thresholds;
  weber: Weber;
  simulated: boolean;
}
