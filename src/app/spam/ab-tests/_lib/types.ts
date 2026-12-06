export type Variant = "a" | "b";
export type AbStatus = "scheduled" | "running" | "finished" | "stopped" | "error";

export type Totals = {
  views: number;
  clicks: number;
  atbs: number;
  orders: number;
  spend: number;
  seconds: number;
  cycles: number;
};

export type VerdictKind = "no_data" | "not_significant" | "winner" | "no_winner";

export type Verdict = {
  kind: VerdictKind;
  winner: Variant | null;
  /** Photo with the higher CTR so far, significant or not. */
  leader: Variant | null;
  ctr_confidence: number | null;
  ctr_diff: number | null;
};

export type AbPhoto = {
  url: string;
  thumb_url: string;
  width: number | null;
  height: number | null;
  /** False for photo A until the test starts and saves it from the card. */
  saved: boolean;
};

export type AbActions = {
  stop: boolean;
  start: boolean;
  edit_schedule: boolean;
  extend: boolean;
  edit_campaigns: boolean;
  apply: boolean;
  archive: boolean;
  delete: boolean;
};

export type AbTestSummary = {
  id: number;
  name: string;
  nm_id: number;
  vendor_code: string | null;
  product_name: string | null;
  note: string | null;
  status: AbStatus;
  stopping: boolean;
  starting: boolean;
  archived: boolean;
  error: string | null;
  duration_days: number;
  max_views: number;
  rotation_minutes: number;
  apply_winner: boolean;
  created_at: string | null;
  start_at: string | null;
  started_at: string | null;
  ends_at: string | null;
  finished_at: string | null;
  next_switch_at: string | null;
  current_variant: Variant | null;
  photo_in_card: Variant | null;
  pending_photo: Variant | null;
  photo_error: string | null;
  photos: { a: AbPhoto | null; b: AbPhoto | null };
  /** Campaigns the seller picked; null = every campaign with the product. */
  campaigns: PickedCampaign[] | null;
  totals: { a: Totals; b: Totals };
  verdict: Verdict;
  progress: number | null;
  actions: AbActions;
  wb_url: string;
};

export type MetricKey =
  | "ctr"
  | "cart_rate"
  | "order_rate"
  | "views"
  | "clicks"
  | "atbs"
  | "orders"
  | "spend"
  | "cpc";

export type Metric = {
  key: MetricKey;
  kind: "rate" | "count" | "money";
  a: number | null;
  b: number | null;
  diff: number | null;
  confidence: number | null;
  significant: boolean;
  better: Variant | null;
};

export type Cycle = {
  id: number;
  variant: Variant;
  started_at: string | null;
  ended_at: string | null;
  views: number;
  clicks: number;
  atbs: number;
  orders: number;
  spend: number;
};

export type AbTestDetails = AbTestSummary & {
  metrics: Metric[];
  cycles: Cycle[];
  cycles_total: number;
  campaign_ids: number[];
};

export type AbAccess = {
  ready: boolean;
  source: "ab" | "chat" | "reanswer" | null;
  own_token: boolean;
  content: boolean;
  promotion: boolean;
  read_only: boolean;
  expired: boolean;
  expires_at: string | null;
  cabinet: string;
};

export type ProductCard = {
  nm_id: number;
  vendor_code: string;
  title: string;
  brand: string;
  subject: string;
  photo: { original: string; big: string; medium: string; thumb: string } | null;
  photos_count: number;
  has_video: boolean;
};

export type Campaign = { id: number; name: string; status: number; active: boolean; gone?: boolean };

export type PickedCampaign = { id: number; name: string };

export type ProductDetails = {
  card: ProductCard;
  campaigns: Campaign[];
  campaigns_error: string | null;
  /** Why a test for this product cannot be created now. */
  blocked: string | null;
};
