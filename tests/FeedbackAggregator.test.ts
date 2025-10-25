import { describe, it, expect, beforeEach } from "vitest";
import {
  ClarityValue,
  noneCV,
  someCV,
  uintCV,
  stringAsciiCV,
  tupleCV,
  listCV,
  buffCV,
  boolCV,
  optionalCV,
  responseOkCV,
  responseErrorCV,
} from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_COURSE_ID = 101;
const ERR_INVALID_RATING = 102;
const ERR_INVALID_REVIEW_HASH = 103;
const ERR_INVALID_THRESHOLD = 104;
const ERR_NO_REVIEWS = 105;
const ERR_ALREADY_TRIGGERED = 106;
const ERR_INVALID_AGGREGATE = 107;
const ERR_INVALID_SENTIMENT = 108;
const ERR_INVALID_ASPECT = 109;
const ERR_CYCLE_NOT_ENDED = 110;
const ERR_INVALID_TIMESTAMP = 111;
const ERR_AUTHORITY_NOT_SET = 112;
const ERR_INVALID_MIN_REVIEWS = 113;
const ERR_INVALID_MAX_ASPECTS = 114;
const ERR_ASPECT_ALREADY_EXISTS = 115;
const ERR_ASPECT_NOT_FOUND = 116;
const ERR_INVALID_WEIGHT = 117;
const ERR_INVALID_PROPOSAL_TRIGGER = 118;
const ERR_INVALID_RESET = 119;
const ERR_INVALID_AGGREGATION_MODE = 120;

interface Aggregate {
  reviewCount: number;
  sumRatings: number;
  avgRating: number | null;
  lastUpdated: number;
  triggerProposal: boolean;
  sentimentPositive: number;
  sentimentNegative: number;
  sentimentNeutral: number;
}

interface AspectAggregate {
  sumScores: number;
  count: number;
  avgScore: number | null;
  weight: number;
}

interface ReviewHash {
  courseId: number;
  timestamp: number;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class FeedbackAggregatorMock {
  state: {
    totalReviews: number;
    minReviewsForTrigger: number;
    ratingThreshold: number;
    authorityContract: string | null;
    aggregationMode: string;
    cycleStart: number;
    cycleDuration: number;
    maxAspects: number;
    courseAggregates: Map<string, Aggregate>;
    aspectAggregates: Map<string, AspectAggregate>;
    reviewHashes: Map<string, ReviewHash>;
    courseAspects: Map<string, string[]>;
  } = {
    totalReviews: 0,
    minReviewsForTrigger: 10,
    ratingThreshold: 70,
    authorityContract: null,
    aggregationMode: "average",
    cycleStart: 0,
    cycleDuration: 1440,
    maxAspects: 5,
    courseAggregates: new Map(),
    aspectAggregates: new Map(),
    reviewHashes: new Map(),
    courseAspects: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";

  reset() {
    this.state = {
      totalReviews: 0,
      minReviewsForTrigger: 10,
      ratingThreshold: 70,
      authorityContract: null,
      aggregationMode: "average",
      cycleStart: 0,
      cycleDuration: 1440,
      maxAspects: 5,
      courseAggregates: new Map(),
      aspectAggregates: new Map(),
      reviewHashes: new Map(),
      courseAspects: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
  }

  isAuthorized(): boolean {
    return this.state.authorityContract === this.caller;
  }

  setAuthority(newAuth: string): Result<boolean> {
    if (!this.isAuthorized()) return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.authorityContract = newAuth;
    return { ok: true, value: true };
  }

  setMinReviews(newMin: number): Result<boolean> {
    if (!this.isAuthorized()) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (newMin <= 0) return { ok: false, value: ERR_INVALID_MIN_REVIEWS };
    this.state.minReviewsForTrigger = newMin;
    return { ok: true, value: true };
  }

  setRatingThreshold(newThresh: number): Result<boolean> {
    if (!this.isAuthorized()) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (newThresh <= 0 || newThresh > 100)
      return { ok: false, value: ERR_INVALID_THRESHOLD };
    this.state.ratingThreshold = newThresh;
    return { ok: true, value: true };
  }

  setAggregationMode(newMode: string): Result<boolean> {
    if (!this.isAuthorized()) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (!["average", "weighted"].includes(newMode))
      return { ok: false, value: ERR_INVALID_AGGREGATION_MODE };
    this.state.aggregationMode = newMode;
    return { ok: true, value: true };
  }

  setCycleDuration(newDur: number): Result<boolean> {
    if (!this.isAuthorized()) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (newDur <= 0) return { ok: false, value: ERR_INVALID_CYCLE_DUR };
    this.state.cycleDuration = newDur;
    return { ok: true, value: true };
  }

  addCourseAspect(
    courseId: number,
    aspect: string,
    weight: number
  ): Result<boolean> {
    if (!this.isAuthorized()) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (courseId <= 0) return { ok: false, value: ERR_INVALID_COURSE_ID };
    if (aspect.length === 0 || aspect.length > 50)
      return { ok: false, value: ERR_INVALID_ASPECT };
    if (weight <= 0 || weight > 100)
      return { ok: false, value: ERR_INVALID_WEIGHT };
    const key = `${courseId}`;
    const aspects = this.state.courseAspects.get(key) || [];
    if (aspects.length >= this.state.maxAspects)
      return { ok: false, value: ERR_INVALID_MAX_ASPECTS };
    if (aspects.includes(aspect))
      return { ok: false, value: ERR_ASPECT_ALREADY_EXISTS };
    aspects.push(aspect);
    this.state.courseAspects.set(key, aspects);
    const aspKey = `${courseId}-${aspect}`;
    this.state.aspectAggregates.set(aspKey, {
      sumScores: 0,
      count: 0,
      avgScore: null,
      weight,
    });
    return { ok: true, value: true };
  }

  submitAnonymizedReview(
    courseId: number,
    rating: number,
    hash: Uint8Array,
    sentiment: number,
    aspects: { aspect: string; score: number }[]
  ): Result<boolean> {
    if (courseId <= 0) return { ok: false, value: ERR_INVALID_COURSE_ID };
    if (rating < 0 || rating > 100)
      return { ok: false, value: ERR_INVALID_RATING };
    if (hash.length !== 32)
      return { ok: false, value: ERR_INVALID_REVIEW_HASH };
    if (![1, 2, 3].includes(sentiment))
      return { ok: false, value: ERR_INVALID_SENTIMENT };
    const hashKey = Array.from(hash).join(",");
    if (this.state.reviewHashes.has(hashKey))
      return { ok: false, value: ERR_INVALID_REVIEW_HASH };
    this.state.reviewHashes.set(hashKey, {
      courseId,
      timestamp: this.blockHeight,
    });
    this.state.totalReviews++;
    const key = `${courseId}`;
    let agg = this.state.courseAggregates.get(key) || {
      reviewCount: 0,
      sumRatings: 0,
      avgRating: null,
      lastUpdated: 0,
      triggerProposal: false,
      sentimentPositive: 0,
      sentimentNegative: 0,
      sentimentNeutral: 0,
    };
    const newCount = agg.reviewCount + 1;
    const newSum = agg.sumRatings + rating;
    const newAvg = newSum / newCount;
    let newPos = agg.sentimentPositive;
    let newNeg = agg.sentimentNegative;
    let newNeu = agg.sentimentNeutral;
    if (sentiment === 1) newPos++;
    else if (sentiment === 2) newNeg++;
    else newNeu++;
    agg = {
      ...agg,
      reviewCount: newCount,
      sumRatings: newSum,
      avgRating: newAvg,
      lastUpdated: this.blockHeight,
      sentimentPositive: newPos,
      sentimentNegative: newNeg,
      sentimentNeutral: newNeu,
    };
    this.state.courseAggregates.set(key, agg);
    for (const { aspect, score } of aspects) {
      if (aspect.length === 0 || aspect.length > 50)
        return { ok: false, value: ERR_INVALID_ASPECT };
      if (score < 0 || score > 100)
        return { ok: false, value: ERR_INVALID_RATING };
      const aspKey = `${courseId}-${aspect}`;
      let aspAgg = this.state.aspectAggregates.get(aspKey) || {
        sumScores: 0,
        count: 0,
        avgScore: null,
        weight: 0,
      };
      const aspNewCount = aspAgg.count + 1;
      const aspNewSum = aspAgg.sumScores + score;
      const aspNewAvg = aspNewSum / aspNewCount;
      aspAgg = {
        ...aspAgg,
        count: aspNewCount,
        sumScores: aspNewSum,
        avgScore: aspNewAvg,
      };
      this.state.aspectAggregates.set(aspKey, aspAgg);
    }
    if (
      agg.reviewCount >= this.state.minReviewsForTrigger &&
      agg.avgRating !== null &&
      agg.avgRating < this.state.ratingThreshold &&
      !agg.triggerProposal
    ) {
      agg.triggerProposal = true;
      this.state.courseAggregates.set(key, agg);
    }
    return { ok: true, value: true };
  }

  resetCycle(courseId: number): Result<boolean> {
    if (!this.isAuthorized()) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (courseId <= 0) return { ok: false, value: ERR_INVALID_COURSE_ID };
    const key = `${courseId}`;
    const agg = this.state.courseAggregates.get(key);
    if (!agg) return { ok: false, value: ERR_NO_REVIEWS };
    if (!agg.triggerProposal) return { ok: false, value: ERR_INVALID_RESET };
    this.state.courseAggregates.set(key, {
      reviewCount: 0,
      sumRatings: 0,
      avgRating: null,
      lastUpdated: this.blockHeight,
      triggerProposal: false,
      sentimentPositive: 0,
      sentimentNegative: 0,
      sentimentNeutral: 0,
    });
    this.state.cycleStart = this.blockHeight;
    return { ok: true, value: true };
  }

  getWeightedAverage(courseId: number): Result<number> {
    const key = `${courseId}`;
    const aspects = this.state.courseAspects.get(key) || [];
    if (aspects.length === 0) return { ok: false, value: ERR_ASPECT_NOT_FOUND };
    let totalScore = 0;
    let totalWeight = 0;
    for (const aspect of aspects) {
      const aspKey = `${courseId}-${aspect}`;
      const aspAgg = this.state.aspectAggregates.get(aspKey);
      if (!aspAgg || aspAgg.avgScore === null)
        return { ok: false, value: ERR_INVALID_AGGREGATE };
      totalScore += aspAgg.avgScore * aspAgg.weight;
      totalWeight += aspAgg.weight;
    }
    return { ok: true, value: totalScore / totalWeight };
  }
}

describe("FeedbackAggregator", () => {
  let contract: FeedbackAggregatorMock;

  beforeEach(() => {
    contract = new FeedbackAggregatorMock();
    contract.reset();
  });

  it("sets authority successfully", () => {
    contract.caller = "ST1TEST";
    contract.state.authorityContract = "ST1TEST";
    const result = contract.setAuthority("ST2NEW");
    expect(result.ok).toBe(true);
    expect(contract.state.authorityContract).toBe("ST2NEW");
  });

  it("rejects unauthorized set authority", () => {
    contract.caller = "ST3FAKE";
    const result = contract.setAuthority("ST2NEW");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("adds course aspect successfully", () => {
    contract.state.authorityContract = "ST1TEST";
    const result = contract.addCourseAspect(1, "Content", 50);
    expect(result.ok).toBe(true);
    const aspects = contract.state.courseAspects.get("1");
    expect(aspects).toEqual(["Content"]);
    const aspAgg = contract.state.aspectAggregates.get("1-Content");
    expect(aspAgg?.weight).toBe(50);
  });

  it("rejects duplicate aspect", () => {
    contract.state.authorityContract = "ST1TEST";
    contract.addCourseAspect(1, "Content", 50);
    const result = contract.addCourseAspect(1, "Content", 30);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ASPECT_ALREADY_EXISTS);
  });

  it("submits review successfully and triggers proposal", () => {
    contract.state.minReviewsForTrigger = 1;
    const hash = new Uint8Array(32).fill(0);
    const aspects = [{ aspect: "Content", score: 80 }];
    const result = contract.submitAnonymizedReview(1, 60, hash, 1, aspects);
    expect(result.ok).toBe(true);
    const agg = contract.state.courseAggregates.get("1");
    expect(agg?.avgRating).toBe(60);
    expect(agg?.triggerProposal).toBe(true);
    expect(contract.state.totalReviews).toBe(1);
  });

  it("rejects invalid rating in review", () => {
    const hash = new Uint8Array(32).fill(0);
    const result = contract.submitAnonymizedReview(1, 101, hash, 1, []);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_RATING);
  });

  it("resets cycle successfully", () => {
    contract.state.authorityContract = "ST1TEST";
    contract.state.courseAggregates.set("1", {
      reviewCount: 10,
      sumRatings: 600,
      avgRating: 60,
      lastUpdated: 0,
      triggerProposal: true,
      sentimentPositive: 0,
      sentimentNegative: 0,
      sentimentNeutral: 0,
    });
    const result = contract.resetCycle(1);
    expect(result.ok).toBe(true);
    const agg = contract.state.courseAggregates.get("1");
    expect(agg?.reviewCount).toBe(0);
    expect(agg?.triggerProposal).toBe(false);
  });

  it("rejects reset without trigger", () => {
    contract.state.authorityContract = "ST1TEST";
    contract.state.courseAggregates.set("1", {
      reviewCount: 10,
      sumRatings: 600,
      avgRating: 60,
      lastUpdated: 0,
      triggerProposal: false,
      sentimentPositive: 0,
      sentimentNegative: 0,
      sentimentNeutral: 0,
    });
    const result = contract.resetCycle(1);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_RESET);
  });

  it("rejects weighted average with no aspects", () => {
    const result = contract.getWeightedAverage(1);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ASPECT_NOT_FOUND);
  });
});
