# Find the award behind a tender title

A buyer has the title of a tender and needs to find its published award. Each search ranks **18,760 descriptions** from UK Contracts Finder. The result includes the procurement ID (OCID), exact GBP amount and source notice. Only text participates in ranking. The amount comes from the retrieved record.

[Inspect four searches](https://nikolatopalov.com/work/paper-trail/#contracts) · [Source, filters and licence](DATA.md) · [Ranking code](retrieval.py) · [Metrics](results.json)

## Results on 7,665 held-out titles

| Ranker | Correct first result | Within first five | Within first twenty |
| --- | ---: | ---: | ---: |
| BM25 | 4,679 · 61.04% | 76.05% | 83.57% |
| BM25 then gradient boosting | **4,786 · 62.44%** | **77.81%** | 83.57% |

Reranking corrected 126 first results and displaced 19 correct ones. That is a net gain of **107** or **1.40 percentage points**. A paired bootstrap over test queries gave a 95% interval of +1.10 to +1.71 points (2,000 draws, seed 42). This quantifies sampling variation on this snapshot with the fitted model held fixed.

**Where it fails.** Roughly one in six target records never reaches the shortlist. No reranker restricted to those 20 candidates can retrieve them. A sensible next experiment would test candidate generation on paraphrases written by buyers.

## Which matches deserve a second look?

The gap between the two highest model scores is a triage signal. I chose the cutoff that kept the largest validation set with at least 95% correct matches, treating equal gaps together. A missing runner-up scores zero. A search with no candidates always goes to review.

| Split | Kept | Correct among kept | Precision | Flagged |
| --- | ---: | ---: | ---: | ---: |
| Validation | 765 | 727 | 95.03% | 1,143 |
| Held out | 3,084 | 2,929 | 94.97% | 4,581 |

The rule kept 40.23% of test queries. **155 of those matches were still wrong.** A high margin does not verify the answer. A reviewer should check the linked record before using an award value.

## Four decisions to inspect

Each row links to the expected Cabinet Office record. The amounts below are the awards attached to the top-ranked documents. The [sample traces](examples.json) include the returned titles and IDs. I selected them to illustrate different outcomes.

| Public tender | BM25 | Reranked | Actual award | Sent to review |
| --- | ---: | ---: | ---: | --- |
| [Service desk](https://www.contractsfinder.service.gov.uk/Published/OCDS/Record/ocds-b5fd17-0760cbf5-6195-45a8-9c04-43ea0f38169a) | £74,250 | £563,110.10 | £563,110.10 | Yes |
| [Travel corridors](https://www.contractsfinder.service.gov.uk/Published/OCDS/Record/ocds-b5fd17-4c5e1d2a-aa4d-40c0-9604-3fab3f870b4c) | £52,000 | £79,500 | £52,000 | Yes |
| [iPads and accessories](https://www.contractsfinder.service.gov.uk/Published/OCDS/Record/ocds-b5fd17-14e84e9c-03b4-4db9-9e4c-bc2920e13145) | £1,000,000 | £1,000,000 | £34,686 | No |
| [Fire station heating](https://www.contractsfinder.service.gov.uk/Published/OCDS/Record/ocds-b5fd17-02852fac-b9f6-4088-9298-8c691755a296) | £70,000 | £70,000 | £70,000 | No |

The iPad search illustrates the risk of accepting a confident match. Both methods found a [different Apple award](https://www.contractsfinder.service.gov.uk/Published/OCDS/Record/ocds-b5fd17-41e07957-462f-479d-8eb0-8f7720dc8ee6) and the review rule let it through.

## Reproduce the scores

Run from the repository root using Python 3.12. Downloading the pinned public archive requires network access. The offline tests work without the dataset.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r benchmark/requirements.txt
python -B -m unittest discover -s benchmark -v
python benchmark/evaluate.py --download > benchmark/reproduced.json
diff -u benchmark/results.json benchmark/reproduced.json
```

For a local copy, replace `--download` with `--data /path/to/128-2024.jsonl.gz`. Run the optional commands below separately. Each rebuilds the index and fits the model in memory. The first returns up to three candidates. The second saves every held-out prediction locally for inspection.

```sh
python benchmark/evaluate.py --query "Dolgellau Fire Station Heating Upgrade"
python benchmark/evaluate.py --traces benchmark/predictions.jsonl
python benchmark/check_examples.py benchmark/predictions.jsonl
```

## Experimental design

1. **Build a fixed corpus.** Start with 73,931 compiled releases. Retain unambiguous single-award records with a positive GBP amount and an official notice. Remove duplicate titles, duplicate descriptions and descriptions containing their full title before and after tokenization. The [data card](DATA.md) gives exact filters and fingerprints.
2. **Separate query labels.** Hash the OCID into train (9,187), validation (1,908) and test (7,665). The searchable collection includes all descriptions. Test titles and their labels never enter model fitting or cutoff selection. This is a fixed-index search task. It does not evaluate future awards or unseen organizations.
3. **Retrieve up to 20 descriptions.** BM25 uses positive IDF, k1 = 1.2 and b = 0.75. Each distinct query term votes once. Discard zero scores. Resolve ties in ascending OCID order.
4. **Learn from hard negatives.** Train a histogram gradient boosting classifier on the training shortlists. An exact OCID match is positive. Other retrieved records are negatives. Training never inserts a missing positive. Features include BM25, initial rank, score relative to the leader, TF-IDF cosine, term coverage, early matches, phrase overlap and character trigrams. Tied predictions preserve BM25 order.
5. **Check the citation.** The first result must return the linked OCID, amount and notice URL together. Recall at five and twenty counts queries whose linked record appears within that rank. The ID determines the other fields, so these are retrieval metrics. They do not measure independent price extraction, human-written query relevance, invoice reconciliation or language-model accuracy.

Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Source: [UK Contracts Finder via the Open Contracting Partnership](https://data.open-contracting.org/en/publication/128).
