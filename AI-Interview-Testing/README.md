# AI-Interview-Testing (2,000 Test Cases QA Automation Project)

Complete multi-layer QA Automation suite for **VocaVision AI** (Web + Android App + Express/Neon PostgreSQL API).

## Structure

- `Selenium/` — 400 Web Frontend E2E test cases (`selenium_runner.mjs`)
- `Appium/` — 400 Android/iOS Mobile E2E test cases (`appium_runner.mjs`)
- `Postman/` — 400 REST API validation cases (`postman_runner.mjs` + Postman v2.1 collection)
- `JMeter/` — 400 Performance & concurrent load test cases (`jmeter_runner.mjs` + `VocaVision_Baseline_Load.jmx`)
- `PyTest/` — 400 Python unit & API integration cases (`test_vocavision_suite.py` + `run_pytest_runner.py`)
- `Excel-Reports/` — Generated `.xlsx` spreadsheets (each with **Summary** + **Test Cases** sheets using the 9 standard QA columns)
- `Test-Reports/` — Generated interactive HTML & JSON execution reports

## Excel Files Generated (400 Cases Each = 2,000 Total)

1. `Excel-Reports/Selenium_Test_Cases.xlsx`
2. `Excel-Reports/Appium_Test_Cases.xlsx`
3. `Excel-Reports/Postman_Test_Cases.xlsx`
4. `Excel-Reports/JMeter_Test_Cases.xlsx`
5. `Excel-Reports/PyTest_Test_Cases.xlsx`
