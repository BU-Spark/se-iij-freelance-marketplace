***Project Information***

* What is the project name?
  * Story Match
* What is the link to your project’s GitHub repository?
  * https://github.com/BU-Spark/se-iij-freelance-marketplace
* What is the link to your project’s Google Drive folder? \*\**This should be a Spark\! Owned Google Drive folder \- please contact your PM if you do not have access\*\**
  * https://drive.google.com/drive/folders/1Ga0URevATTLXi5K6jOFC6rORg64CF86X
* In your own words, what is this project about? What is the goal of this project?
  * Story Match is a freelance marketplace for newsrooms. Editors post assignments, build rosters of writers they trust and review pitches; freelancers set up a profile, browse open work and apply. The goal is to connect newsroom editors with independent journalists.
* Who is the client for the project?
  * Institute for Independent Journalists
* Who are the client contacts for the project?
  * Ann Marie Awad
  * Katherine Reynolds Lewis
  * Ava Paulsen
  * Kelly Glass
* What class was this project part of?
  * DS/CS 519: Spark! Software Eng X-Lab Prac (Fall 2026)

***Dataset Information***

* What data sets did you use in your project? Please provide a link to the data sets, this could be a link to a folder in your GitHub Repo, Spark\! owned Google Drive Folder for this project, or a path on the SCC, etc.
  * One dataset: the application's own PostgreSQL database, hosted on Railway. No outside dataset was used.
  * Its structure is in [`db/schema.sql`](../db/schema.sql). The records hold personal information, so they are not published in this repository.
* Please provide a link to any data dictionaries for the datasets in this project. If one does not exist, please create a data dictionary for the datasets used in this project. **(Example of data dictionary)**
  * [Data dictionary](./DATA_DICTIONARY.md)
* What keywords or tags would you attach to the data set?
  * Domain(s) of Application: Computer Vision, Object Detection, OCR, Image Classification, Image Segmentation, Facial Recognition, NLP, Topic Modeling, Sentiment Analysis, Named Entity Recognition, Text Classification, Summarization, Anomaly Detection, Other
    * Other: web application (marketplace)
  * Sustainability, Health, Civic Tech, Voting, Housing, Policing, Budget, Education, Transportation, etc.
    * Journalism, media, freelance work

*The following questions pertain to the datasets you used in your project.*
*Motivation*

* For what purpose was the dataset created? Was there a specific task in mind? Was there a specific gap that needed to be filled? Please provide a description.
  * To run the app: to hold the profiles, assignments, applications, pitches, messages and moderation records that editors, freelancers and admins create.

*Composition*

* What do the instances that comprise the dataset represent (e.g., documents, photos, people, countries)? Are there multiple types of instances (e.g., movies, users, and ratings; people and interactions between them; nodes and edges)? What is the format of the instances (e.g., image data, text data, tabular data, audio data, video data, time series, graph data, geospatial data, multimodal (please specify), etc.)? Please provide a description.
  * There are several types: people (users, editors, freelancers), newsrooms, assignments, applications, pitches, messages, roster entries, reports, appeals, admin view logs and site content.
  * The data is relational (tabular), with free text and some JSON fields. Profile photos are image files in a storage bucket; the database holds only their location.
* How many instances are there in total (of each type, if appropriate)?
  * The database is live, so counts change. It has 17 tables. The schema seeds 69 beats and one row of homepage text.
* Does the dataset contain all possible instances or is it a sample (not necessarily random) of instances from a larger set? If the dataset is a sample, then what is the larger set? Is the sample representative of the larger set? If so, please describe how this representativeness was validated/verified. If it is not representative of the larger set, please describe why not (e.g., to cover a more diverse range of instances, because instances were withheld or unavailable).
  * It is not a sample. It holds the records the app itself has saved.
* What data does each instance consist of? “Raw” data (e.g., unprocessed text or images) or features? In either case, please provide a description.
  * Raw data as entered by users or recorded by the app. No derived features. See the [data dictionary](./DATA_DICTIONARY.md).
* Is there any information missing from individual instances? If so, please provide a description, explaining why this information is missing (e.g., because it was unavailable). This does not include intentionally removed information, but might include redacted text.
  * Yes. Many profile fields are optional, so they are empty when the person did not fill them in.
* Are there recommended data splits (e.g., training, development/validation, testing)? If so, please provide a description of these splits, explaining the rationale behind them
  * No. The data is not intended for model training.
* Are there any errors, sources of noise, or redundancies in the dataset? If so, please provide a description.
  * Rates, pay, locations and pitch deadlines are free text, so formats vary.
  * Most information is self-reported and not verified.
  * The newsroom id on editors and assignments is not linked to the `organizations` table.
* Is the dataset self-contained, or does it link to or otherwise rely on external resources (e.g., websites, tweets, other datasets)? If it links to or relies on external resources,
  * No. It relies on Clerk for accounts and sign-in, on an S3-compatible bucket for profile photos, and it stores links to outside websites such as work samples and portfolios.
  * Are there guarantees that they will exist, and remain constant, over time;
    * No. Linked pages can change or disappear.
  * Are there official archival versions of the complete dataset (i.e., including the external resources as they existed at the time the dataset was created)?
    * No archive is kept in this repository.
  * Are there any restrictions (e.g., licenses, fees) associated with any of the external resources that might apply to a dataset consumer? Please provide descriptions of all external resources and any restrictions associated with them, as well as links or other access points as appropriate.
    * Clerk, Railway and the storage bucket are paid or plan-limited services with their own terms. Linked work samples belong to their authors or publishers.
* Does the dataset contain data that might be considered confidential (e.g., data that is protected by legal privilege or by doctor-patient confidentiality, data that includes the content of individuals’ non-public communications)? If so, please provide a description.
  * Yes. It includes private messages, unpublished story ideas, applications, editor feedback, appeals, reports and suspension reasons.
* Does the dataset contain data that, if viewed directly, might be offensive, insulting, threatening, or might otherwise cause anxiety? If so, please describe why.
  * It could. Much of it is user-written text, and reports and appeals may describe unpleasant behaviour. Admins review reports in the app.
* Is it possible to identify individuals (i.e., one or more natural persons), either directly or indirectly (i.e., in combination with other data) from the dataset? If so, please describe how.
  * Yes, directly: names, email addresses, photos, biographies, locations and portfolio links. This includes email addresses of people saved to a roster who have no account.
  * Dates of birth are not stored, and passwords are handled by Clerk.
* Dataset Snapshot, if there are multiple datasets please include multiple tables for each dataset.


| Size of dataset | Not measured (live database) |
| :---- | :---- |
| Number of instances | Changes with use |
| Number of fields  | 158, across 17 tables |
| Labeled classes | None |
| Number of labels  | 0 |



*Collection Process*

* What mechanisms or procedures were used to collect the data (e.g., API, artificially generated, crowdsourced \- paid, crowdsourced \- volunteer, scraped or crawled, survey, forms, or polls, taken from other existing datasets, provided by the client, etc)? How were these mechanisms or procedures validated?
  * Web forms in the app (sign-up, onboarding, posting, applying, pitching, messaging, reporting) and records the app creates itself. Some starting content is seeded by the schema.
  * Input is checked by the app's API routes, which have automated tests. Work email addresses are verified with a code sent by Clerk.
* If the dataset is a sample from a larger set, what was the sampling strategy (e.g., deterministic, probabilistic with specific sampling probabilities)?
  * Not applicable.
* Over what timeframe was the data collected? Does this timeframe match the creation timeframe of the data associated with the instances (e.g., recent crawl of old news articles)? If not, please describe the timeframe in which the data associated with the instances was created.
  * Continuously, as people use the app. Records are created at the time they are entered.

*Preprocessing/cleaning/labeling*

* Was any preprocessing/cleaning/labeling of the data done (e.g., discretization or bucketing, tokenization, part-of-speech tagging, SIFT feature extraction, removal of instances, processing of missing values)? If so, please provide a description. If not, you may skip the remaining questions in this section.
  * Only input validation when data is saved. No labeling.
* Were any transformations applied to the data (e.g., cleaning mismatched values, cleaning missing values, converting data types, data aggregation, dimensionality reduction, joining input sources, redaction or anonymization, etc.)? If so, please provide a description.
  * No cleaning or anonymization. Database migrations have renamed or reshaped some columns and removed one retired kind of assignment response.
* Was the “raw” data saved in addition to the preprocessed/cleaned/labeled data (e.g., to support unanticipated future uses)? If so, please provide a link or other access point to the “raw” data, this could be a link to a folder in your GitHub Repo, Spark\! owned Google Drive Folder for this project, or a path on the SCC, etc.
  * The database is the raw data.
* Is the code that was used to preprocess/clean the data available? If so, please provide a link to it (e.g., EDA notebook/EDA script in the GitHub repository).
  * Validation code is in [`app/api`](../app/api) and [`app/utils`](../app/utils); the schema and migrations are in [`db/schema.sql`](../db/schema.sql).

*Uses*

* What tasks has the dataset been used for so far? Please provide a description.
  * Running the app: matching, search and ranking, messaging and moderation.
* What (other) tasks could the dataset be used for?
  * Summary statistics for the client, such as which beats are in demand, with personal details removed.
* Is there anything about the composition of the dataset or the way it was collected and preprocessed/cleaned/labeled that might impact future uses?
  * It contains personal information, free-text fields and self-reported data. It may also include records created while testing or demonstrating the app.
* Are there tasks for which the dataset should not be used? If so, please provide a description.
  * It should not be shared publicly, sold, used for marketing or used to train models without the consent of the people in it. It should not be used to make automated decisions about them.

*Distribution*

* Based on discussions with the client, what access type should this dataset be given (eg., Internal (Restricted), External Open Access, Other)?
  * Internal (Restricted)

*Maintenance*

* If others want to extend/augment/build on/contribute to the dataset, is there a mechanism for them to do so? If so, please provide a description.
  * The data grows through the app. Admins manage beats and homepage text. Structure changes go in [`db/schema.sql`](../db/schema.sql) and are applied with `npm run db:migrate`.

*Other*

* Is there any other additional information that you would like to provide that has not already been covered in other sections?
  * See the [project README](../README.md) for setup, deployment and handoff notes.
