.PHONY: pipeline test icons

pipeline:
	python ml/collect_data.py
	python ml/clean_data.py
	python ml/build_dataset.py
	python ml/train.py
	python ml/evaluate.py
	python ml/export_model.py
	python ml/make_golden.py

icons:
	python scripts/generate_icons.py

test:
	pytest ml/tests
	npm test
