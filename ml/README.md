# FinSco category model

`category_training.csv` contains 264 fictional transaction descriptions, balanced across 11 categories. It contains no account data or personal transaction records.

Run `node ml/train_category_model.mjs` from the project root to train the browser model and write `artifacts/finai/src/data/category-model.json`. The script fits a TF-IDF + multinomial Logistic Regression classifier, prints a deterministic stratified holdout score, then retrains on all examples for the browser export.

The web app runs that model locally in the browser. Descriptions are not sent to the training script or a model service. The Python reference in `finai_ml.py` uses the same CSV with scikit-learn.

The current 84.8% holdout score is from synthetic descriptions held out from this small dataset; it is only a rough classroom demonstration, not a measure of real-world accuracy. Real bank descriptions vary by merchant and format, so guesses should be reviewed. The model's displayed probability is a confidence estimate, not a guarantee.

