(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-COURSE-ID u101)
(define-constant ERR-INVALID-RATING u102)
(define-constant ERR-INVALID-REVIEW-HASH u103)
(define-constant ERR-INVALID-THRESHOLD u104)
(define-constant ERR-NO-REVIEWS u105)
(define-constant ERR-ALREADY-TRIGGERED u106)
(define-constant ERR-INVALID-AGGREGATE u107)
(define-constant ERR-INVALID-SENTIMENT u108)
(define-constant ERR-INVALID-ASPECT u109)
(define-constant ERR-CYCLE-NOT-ENDED u110)
(define-constant ERR-INVALID-TIMESTAMP u111)
(define-constant ERR-AUTHORITY-NOT-SET u112)
(define-constant ERR-INVALID-MIN-REVIEWS u113)
(define-constant ERR-INVALID-MAX-ASPECTS u114)
(define-constant ERR-ASPECT-ALREADY-EXISTS u115)
(define-constant ERR-ASPECT-NOT-FOUND u116)
(define-constant ERR-INVALID-WEIGHT u117)
(define-constant ERR-INVALID-PROPOSAL-TRIGGER u118)
(define-constant ERR-INVALID-RESET u119)
(define-constant ERR-INVALID-AGGREGATION-MODE u120)

(define-data-var total-reviews uint u0)
(define-data-var min-reviews-for-trigger uint u10)
(define-data-var rating-threshold uint u70)
(define-data-var authority-contract (optional principal) none)
(define-data-var aggregation-mode (string-ascii 10) "average")
(define-data-var cycle-start uint u0)
(define-data-var cycle-duration uint u1440)
(define-data-var max-aspects uint u5)

(define-map course-aggregates
  { course-id: uint }
  {
    review-count: uint,
    sum-ratings: uint,
    avg-rating: (optional uint),
    last-updated: uint,
    trigger-proposal: bool,
    sentiment-positive: uint,
    sentiment-negative: uint,
    sentiment-neutral: uint
  }
)

(define-map aspect-aggregates
  { course-id: uint, aspect: (string-ascii 50) }
  {
    sum-scores: uint,
    count: uint,
    avg-score: (optional uint),
    weight: uint
  }
)

(define-map review-hashes
  { hash: (buff 32) }
  { course-id: uint, timestamp: uint }
)

(define-map course-aspects
  { course-id: uint }
  (list 5 (string-ascii 50))
)

(define-read-only (get-aggregate (course-id uint))
  (map-get? course-aggregates { course-id: course-id })
)

(define-read-only (get-aspect-aggregate (course-id uint) (aspect (string-ascii 50)))
  (map-get? aspect-aggregates { course-id: course-id, aspect: aspect })
)

(define-read-only (get-total-reviews)
  (var-get total-reviews)
)

(define-read-only (get-review-hash (hash (buff 32)))
  (map-get? review-hashes { hash: hash })
)

(define-read-only (get-course-aspects (course-id uint))
  (map-get? course-aspects { course-id: course-id })
)

(define-private (validate-course-id (id uint))
  (if (> id u0) (ok true) (err ERR-INVALID-COURSE-ID))
)

(define-private (validate-rating (rating uint))
  (if (and (>= rating u0) (<= rating u100)) (ok true) (err ERR-INVALID-RATING))
)

(define-private (validate-review-hash (hash (buff 32)))
  (if (is-eq (len hash) u32) (ok true) (err ERR-INVALID-REVIEW-HASH))
)

(define-private (validate-sentiment (sentiment uint))
  (if (or (is-eq sentiment u1) (is-eq sentiment u2) (is-eq sentiment u3)) (ok true) (err ERR-INVALID-SENTIMENT))
)

(define-private (validate-aspect (aspect (string-ascii 50)))
  (if (and (> (len aspect) u0) (<= (len aspect) u50)) (ok true) (err ERR-INVALID-ASPECT))
)

(define-private (validate-threshold (thresh uint))
  (if (and (> thresh u0) (<= thresh u100)) (ok true) (err ERR-INVALID-THRESHOLD))
)

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height) (ok true) (err ERR-INVALID-TIMESTAMP))
)

(define-private (validate-weight (weight uint))
  (if (and (> weight u0) (<= weight u100)) (ok true) (err ERR-INVALID-WEIGHT))
)

(define-private (validate-aggregation-mode (mode (string-ascii 10)))
  (if (or (is-eq mode "average") (is-eq mode "weighted")) (ok true) (err ERR-INVALID-AGGREGATION-MODE))
)

(define-private (is-authorized)
  (match (var-get authority-contract) auth (is-eq tx-sender auth) false)
)

(define-public (set-authority (new-auth principal))
  (begin
    (asserts! (is-authorized) (err ERR-NOT-AUTHORIZED))
    (var-set authority-contract (some new-auth))
    (ok true)
  )
)

(define-public (set-min-reviews (new-min uint))
  (begin
    (asserts! (is-authorized) (err ERR-NOT-AUTHORIZED))
    (asserts! (> new-min u0) (err ERR-INVALID-MIN-REVIEWS))
    (var-set min-reviews-for-trigger new-min)
    (ok true)
  )
)

(define-public (set-rating-threshold (new-thresh uint))
  (begin
    (asserts! (is-authorized) (err ERR-NOT-AUTHORIZED))
    (try! (validate-threshold new-thresh))
    (var-set rating-threshold new-thresh)
    (ok true)
  )
)

(define-public (set-aggregation-mode (new-mode (string-ascii 10)))
  (begin
    (asserts! (is-authorized) (err ERR-NOT-AUTHORIZED))
    (try! (validate-aggregation-mode new-mode))
    (var-set aggregation-mode new-mode)
    (ok true)
  )
)

(define-public (set-cycle-duration (new-dur uint))
  (begin
    (asserts! (is-authorized) (err ERR-NOT-AUTHORIZED))
    (asserts! (> new-dur u0) (err ERR-INVALID-CYCLE-DUR))
    (var-set cycle-duration new-dur)
    (ok true)
  )
)

(define-public (add-course-aspect (course-id uint) (aspect (string-ascii 50)) (weight uint))
  (begin
    (asserts! (is-authorized) (err ERR-NOT-AUTHORIZED))
    (try! (validate-course-id course-id))
    (try! (validate-aspect aspect))
    (try! (validate-weight weight))
    (let ((aspects (default-to (list) (map-get? course-aspects { course-id: course-id }))))
      (asserts! (< (len aspects) (var-get max-aspects)) (err ERR-INVALID-MAX-ASPECTS))
      (asserts! (is-none (index-of aspects aspect)) (err ERR-ASPECT-ALREADY-EXISTS))
      (map-set course-aspects { course-id: course-id } (append aspects aspect))
      (map-set aspect-aggregates { course-id: course-id, aspect: aspect }
        { sum-scores: u0, count: u0, avg-score: none, weight: weight })
      (ok true)
    )
  )
)

(define-public (submit-anonymized-review (course-id uint) (rating uint) (hash (buff 32)) (sentiment uint) (aspects (list 5 { aspect: (string-ascii 50), score: uint })))
  (begin
    (try! (validate-course-id course-id))
    (try! (validate-rating rating))
    (try! (validate-review-hash hash))
    (try! (validate-sentiment sentiment))
    (asserts! (is-none (map-get? review-hashes { hash: hash })) (err ERR-INVALID-REVIEW-HASH))
    (map-set review-hashes { hash: hash } { course-id: course-id, timestamp: block-height })
    (var-set total-reviews (+ (var-get total-reviews) u1))
    (let ((agg (default-to { review-count: u0, sum-ratings: u0, avg-rating: none, last-updated: u0, trigger-proposal: false, sentiment-positive: u0, sentiment-negative: u0, sentiment-neutral: u0 }
                           (map-get? course-aggregates { course-id: course-id }))))
      (let ((new-count (+ (get review-count agg) u1))
            (new-sum (+ (get sum-ratings agg) rating))
            (new-avg (some (/ new-sum new-count)))
            (new-pos (if (is-eq sentiment u1) (+ (get sentiment-positive agg) u1) (get sentiment-positive agg)))
            (new-neg (if (is-eq sentiment u2) (+ (get sentiment-negative agg) u1) (get sentiment-negative agg)))
            (new-neu (if (is-eq sentiment u3) (+ (get sentiment-neutral agg) u1) (get sentiment-neutral agg))))
        (map-set course-aggregates { course-id: course-id }
          { review-count: new-count, sum-ratings: new-sum, avg-rating: new-avg, last-updated: block-height,
            trigger-proposal: (get trigger-proposal agg), sentiment-positive: new-pos, sentiment-negative: new-neg, sentiment-neutral: new-neu })
        (fold update-aspect-aggregates aspects (ok true))
        (try! (check-thresholds course-id))
        (ok true)
      )
    )
  )
)

(define-private (update-aspect-aggregates (aspect-entry { aspect: (string-ascii 50), score: uint }) (prev (response bool uint)))
  (match prev ok-val
    (let ((aspect (get aspect aspect-entry))
          (score (get score aspect-entry))
          (course-id (get course-id (unwrap-panic (get-review-hash (hash160 (as-max-len? aspect u32)))))))
      (try! (validate-aspect aspect))
      (try! (validate-rating score))
      (let ((asp-agg (default-to { sum-scores: u0, count: u0, avg-score: none, weight: u0 }
                                 (map-get? aspect-aggregates { course-id: course-id, aspect: aspect }))))
        (let ((new-count (+ (get count asp-agg) u1))
              (new-sum (+ (get sum-scores asp-agg) score))
              (new-avg (some (/ new-sum new-count))))
          (map-set aspect-aggregates { course-id: course-id, aspect: aspect }
            { sum-scores: new-sum, count: new-count, avg-score: new-avg, weight: (get weight asp-agg) })
          (ok true)
        )
      )
    )
    err-val (err err-val)
  )
)

(define-private (check-thresholds (course-id uint))
  (let ((agg (unwrap! (map-get? course-aggregates { course-id: course-id }) (err ERR-NO-REVIEWS))))
    (if (and (>= (get review-count agg) (var-get min-reviews-for-trigger))
             (is-some (get avg-rating agg))
             (< (unwrap! (get avg-rating agg) (err ERR-INVALID-AGGREGATE)) (var-get rating-threshold))
             (not (get trigger-proposal agg)))
        (begin
          (map-set course-aggregates { course-id: course-id } (merge agg { trigger-proposal: true }))
          (print { event: "proposal-triggered", course-id: course-id })
          (ok true)
        )
        (ok false)
    )
  )
)

(define-public (reset-cycle (course-id uint))
  (begin
    (asserts! (is-authorized) (err ERR-NOT-AUTHORIZED))
    (try! (validate-course-id course-id))
    (let ((agg (unwrap! (map-get? course-aggregates { course-id: course-id }) (err ERR-NO-REVIEWS))))
      (asserts! (get trigger-proposal agg) (err ERR-INVALID-RESET))
      (map-set course-aggregates { course-id: course-id }
        { review-count: u0, sum-ratings: u0, avg-rating: none, last-updated: block-height, trigger-proposal: false,
          sentiment-positive: u0, sentiment-negative: u0, sentiment-neutral: u0 })
      (var-set cycle-start block-height)
      (ok true)
    )
  )
)

(define-public (get-weighted-average (course-id uint))
  (let ((aspects (default-to (list) (map-get? course-aspects { course-id: course-id }))))
    (if (is-eq (len aspects) u0)
        (err ERR-ASPECT-NOT-FOUND)
        (fold calculate-weighted aspects (ok { total-score: u0, total-weight: u0 }))
    )
  )
)

(define-private (calculate-weighted (aspect (string-ascii 50)) (acc (response { total-score: uint, total-weight: uint } uint)))
  (match acc ok-val
    (let ((asp-agg (unwrap! (map-get? aspect-aggregates { course-id: (as-contract tx-sender), aspect: aspect }) (err ERR-ASPECT-NOT-FOUND))))
      (ok { total-score: (+ (get total-score ok-val) (* (unwrap! (get avg-score asp-agg) (err ERR-INVALID-AGGREGATE)) (get weight asp-agg))),
            total-weight: (+ (get total-weight ok-val) (get weight asp-agg)) })
    )
    err-val (err err-val)
  )
)