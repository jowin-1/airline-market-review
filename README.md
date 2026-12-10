# Route Market Review Workbench: Domain Description

## Business process and purpose

Northstar Air is a fictional airline. In this project’s scenario, its revenue and network analysts monitor U.S. domestic nonstop markets—airport pairs—to understand fares, carrier presence, passenger traffic, and available capacity. They use quarterly Bureau of Transportation Statistics data: DB1B Market measures sampled ticket fares and passengers, while T-100 Domestic Segment reports carrier departures, passengers, and seats.

Analysts need to identify service changes that merit follow-up, compare the market-wide and carrier-level measures, explain what they observe, and recommend whether to monitor the market or consider a fare or capacity action. Reviewers examine the evidence and rationale, then approve, reject, or return the review. The workbench brings these steps together so the supporting measures and decision history remain traceable.

For this project, an **exit** is a rule-based service classification, not proof that an airline permanently left a market. A **service-reduction flag** means fewer than 60 T-100 departures in a quarter. A **complete-exit flag** means zero T-100 departures after at least 60 in the prior quarter. These flags identify cases to review; they do not establish why fares changed.

## Users, workflow, and pain points

**Analysts** select a market and review period, compare quarterly market and carrier measures, attach relevant carrier measures as evidence, summarize findings, and submit a recommendation. **Reviewers** assess the evidence and recommendation, record a decision and comments, and return reviews that need more analysis. Analysts can revise and resubmit returned reviews.

The process is difficult when fare and operating measures sit in separate datasets, use different definitions, or are compared at different levels. DB1B sampled ticket measures can be mistaken for T-100 reported traffic or airline revenue. Airport pairs can also be double-counted if direction is inconsistent. Finally, a spreadsheet of metrics does not preserve why a case was flagged, which carrier measures supported the analyst’s conclusion, or what the reviewer decided. The system’s dashboard and review queue support comparison across markets and quarters and show review status and decision history.

## Domain model and scope

The finalized Domain Class Diagram has 12 classes. `Airport`, `Market`, `Airline`, and `Quarter` describe the market and reference data. `RouteQuarterMetric` connects a market to a quarter and stores market-level measures; `CarrierRouteQuarterMetric` connects that metric to an airline and stores carrier-level measures. `CompetitionEvent` records the selected service classification and prior-quarter departures. `MarketReview`, `ReviewEvidence`, `Recommendation`, `ReviewDecision`, and `User` represent the analyst and reviewer workflow. The three association classes are `RouteQuarterMetric`, `CarrierRouteQuarterMetric`, and `ReviewEvidence`. A review stores its own start and end dates rather than linking directly to one quarter. Analyst and reviewer are roles on `User`, not separate subclasses.

Each market is one undirected airport pair, stored once in a consistent airport-code order. The project covers U.S. domestic nonstop markets and quarterly historical measures. It excludes booking-level records, fare inventory, real-time pricing, schedule optimization, airline costs and profits, and automated pricing decisions. A future version could add monthly data, seasonality comparisons, schedule information, and forecasting while keeping sampled ticket measures distinct from reported traffic and capacity.
