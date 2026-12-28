# Changelog

Every version of NosiFit and what changed in it. The website, the API, the
Telegram bot and the mobile apps share one version number (`VERSION`); how
it is chosen is in [docs/versioning.md](docs/versioning.md).

While the version starts with 0 the product is in beta; 1.0.0 will be the
public launch. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.21.0] - 2026-12-28

### Added

- A confirmed set can be corrected right in the workout player: tap it, change
  the repetitions or the weight and save. Before, the player had to be closed.

### Changed

- The phone's screen stays on while the workout player is open, so the rest
  timer and the next set are in view without unlocking the phone. In a browser
  that cannot keep it on, and with a battery saver, it dims as before.

### Fixed

- The rest timer goes on counting when an exercise is added during the pause.
  It used to start over.

## [0.20.6] - 2026-12-26

### Fixed

- When the night, a product or exercise search, the list of habits or a
  calendar fails to load, the page says so and offers to try again. It used to
  ask about sleep that was already logged, or say that nothing was found.

## [0.20.5] - 2026-12-26

### Fixed

- Food, water, a sport session, "Copy yesterday" and a new plan are no longer
  stored twice when the connection breaks while saving and you try again. After
  a failed save the screen also shows what has really been stored.

## [0.20.4] - 2026-12-26

### Fixed

- The recovery score takes today's workout into account right away. It used to
  change only with the next habit or night, so a hard workout logged last left
  it as high as before. The same goes for a planned workout marked as done,
  today's or one from earlier in the week.

## [0.20.2] - 2026-12-25

### Fixed

- The training history, its calendar and the page of a day count the same sets.
  The list used to show sets weighted by effort, so 13 logged sets read as 11.
  A day of stretching alone is now in the list too, and a workout that ran past
  midnight is on the day it started.
- The captions under the numbers are no longer cut off: "workouts this week" and
  the others wrap onto a second line on a phone and in the longer languages. The
  date of the last workout fits its column without the weekday.
- A single weighing can be corrected or deleted: the way to the weight history
  is there from the first weighing instead of the second.
- Changing the day in the steps form keeps the number already typed.

## [0.20.1] - 2026-12-25

### Fixed

- A failed refresh no longer closes what is already open. The training plan and
  history, other sports, the food diary, the weight history, recovery, steps,
  the profile, the settings and Today keep what they last showed, with a note
  and a "Try again" button. An error used to take its place, and with it went an
  exercise just added to the plan, a half-filled form or an open history.
- When one part of Today or Recovery cannot be loaded, the rest of the page no
  longer disappears every time you come back to it.
- Equipment and injuries that were saved stay saved. When the refresh after them
  failed, the next edit started from the old list and undid the first one.

## [0.20.0] - 2026-12-25

### Added

- Tapping an exercise's picture shows how it is done: an animated figure with a
  pause button, the steps, two common mistakes and the main muscles. It works
  in the plan, the suggestions, the exercise picker, during a workout and on a
  past day, for all 204 exercises and in every language.

### Fixed

- With one sheet open over another, Escape closes only the top one.
- The pictograms of planks, push-ups, hinges and rows keep a straight body and
  put the hips where they belong.

## [0.19.1] - 2026-12-24

### Fixed

- A workout is no longer recorded twice when the connection breaks while it is
  being saved: the next try updates the one that was already stored.
- The workout player stays open when today's workout cannot be refreshed. It
  used to close, and the next set could replace everything logged before. The
  list stays as well, with a note and a "Try again" button.
- A second try after a failed save no longer takes back an exercise that was
  added after all, and no longer offers to delete the other workout of that day.
- A page that breaks shows a message with a "Try again" button and keeps the
  navigation. The whole screen used to go blank.

## [0.19.0] - 2026-12-24

### Added

- A forgotten workout can be logged on its own day, up to a year back: with "Log
  a past day" in the training history or by picking the day in its calendar.
- A past workout can be corrected or deleted, however old it is: its exercises,
  sets, reps and weight. Records, muscle readiness and the daily score follow at
  once, and the saved recovery scores of that day and the seven after it are
  calculated again.
- The training calendar goes back at least a year and opens the picked day.

### Fixed

- A workout that runs past midnight stays one workout, on the day it started.
  The site used to record it twice: the sets done before midnight on one day,
  and all of them on the next.
- The training history shows the sets as they were done. Uneven ones used to
  appear as one average, such as 3 × 7 × 81.4 kg.

## [0.18.0] - 2026-12-24

### Added

- A weight can be logged for a day that was missed: the form has a date, up to
  a year back. For a day that already has a weighing it says so before the new
  number replaces it.
- Tapping a weighing in the weight history corrects or removes it, however old
  it is. The list also opens in full when a period has more than ten.

### Changed

- The current weight, which the calorie and water goals and the BMI use, is
  always the newest weighing, not the last one typed in. Removing the newest
  weighing brings the one before it back.
- A new weight saved in the profile is kept in the weight history as today's
  weighing.

### Fixed

- Saving a profile form that was opened before a weighing no longer brings the
  old weight back.

## [0.17.1] - 2026-12-24

### Fixed

- The weight history stays within reach after a break in weighing: its card is
  on Nutrition from the second weighing on, however old, instead of only while
  the last month has two. A new "All" period shows weighings older than a year.

## [0.17.0] - 2026-12-24

### Added

- During a workout the exercise shows what you did last time and your best
  set, and one button repeats last time's sets. A set that beats your best is
  called out as a new record.
- A rest timer starts after every confirmed set. Its length can be changed and
  is remembered; it stays right while the phone is locked.
- Tapping an exercise in the training history opens its own history: the best
  set, a chart of the best set of each day, and every day's sets.
- Weight history: a chart and the weighings of the last month, three months or
  year. The weight card on Nutrition opens it and now covers a month, so
  weighing once a week is enough to see it.

### Changed

- A weight corrected on one set carries over to the later sets that had the
  same weight, instead of having to be typed again.

### Fixed

- On a phone the Finish button of a workout is no longer cut off at the edge.
- A past workout that fails to load says so and offers a retry instead of
  showing an empty list.

## [0.16.0] - 2026-12-20

### Added

- Profile has a Training section: the equipment you own and the body areas to
  spare (neck, shoulder, elbow, wrist, lower back, hip, knee, ankle).
- A generated plan, and the training model's other suggestions, leave out
  exercises that load a spared area: by their main muscles, their movement
  and some known hard cases such as overhead work for a shoulder. It is a broad
  filter, not medical advice, and the app says so. The plan sheet names the
  spared areas.
- Home and outdoor days of a generated plan use the equipment saved there.

## [0.15.0] - 2026-12-20

### Changed

- Every signed-in user can now ask for a recommended weekly plan on the Plan
  tab of Training. It used to need Premium, which nothing could grant any
  more, so nobody saw the button.

### Fixed

- Generating a plan no longer fails with a server error: the app sends the
  number of training days, and the server now spreads that many days over the
  week instead of expecting a list of weekdays.

## [0.14.0] - 2026-12-19

### Changed

- The About, Contact and privacy pages now look like the home page: the same
  backdrop, floating menu, buttons and footer instead of the old coloured glow.
  About is rewritten to describe the app as it is now (training and other
  sports, nutrition, sleep, steps, habits, the Telegram bot) and how it is
  made, in all four languages.
- The home page's second button now scrolls to the tour of the app.

### Fixed

- On tablet widths the menu button no longer sits next to the logo; it goes
  to the right edge.

### Removed

- The demo page, which still showed the old dashboard with figures the app
  no longer has: `/demo` opens the tour on the home page.
- The old "How it works" page: `/info` opens the one inside the app.
- The empty pricing page: `/pricing` opens the home page. NosiFit has no paid
  plan.

## [0.13.4] - 2026-12-19

### Security

- The build tool for the app interface (Vite) is updated to 8.4.4, which
  closes a critical advisory about its development server. The live site
  never runs that server, so it was not exposed; the interface is rebuilt
  and works as before.

## [0.13.3] - 2026-12-15

### Fixed

- The sign-up funnel on the admin page counts people, not robots. A visit to
  the home page or an onboarding screen now counts once the visitor taps,
  scrolls or presses a key; link scanners and crawlers that open a page and
  never touch it were counted as visitors, which made it look as if every
  visitor left the onboarding at the same question. Google's link scanner
  is no longer taken for a person either.

## [0.13.2] - 2026-12-15

### Changed

- A new version reaches the site as soon as its checks pass. The iOS app
  is now built and tested on pull requests and by hand only, so a merge no
  longer waits for a macOS machine that GitHub sometimes never gives, which
  held back two releases.

## [0.13.1] - 2026-12-11

### Added

- A food of your own has a category again (meat, fish, vegetables, sweets
  and others; "Other" unless you pick one). The diet advice uses it to tell
  whole food from processed food; until now only the old nutrition page
  asked for it.

## [0.13.0] - 2026-12-11

### Removed

- The old pages of the site (the classic dashboard, training, nutrition,
  recovery and profile pages, the questionnaire, the tracker and the
  Premium page) with their scripts and styles, and `/plan/json`, which only
  the old plan page used. The app at `/app` does all of it; old addresses
  and bookmarks lead to the matching page there.
- `/premium/activate` and `PREMIUM_SELF_ACTIVATION`, which handed out
  Premium for free during local development. Generating a training plan
  still needs Premium.

### Changed

- Someone who has not agreed to the current privacy policy can still open
  Settings in the app to download their data, withdraw consent or delete
  the account; the consent page and the privacy policy point there.
- After linking Telegram, the page leads to Settings instead of the old
  profile.
- The About, Info, Contact, Demo and Pricing pages always use the public
  layout.

## [0.12.3] - 2026-12-10

### Changed

- The project README describes the app as it is now: the start before
  sign-up, sport tabs, steps, the weekly calorie budget, product
  suggestions, Telegram reminders and the mobile apps.

## [0.12.2] - 2026-12-08

### Changed

- The sign-in, sign-up, password reset and email check pages look like the
  rest of the site: the same dark background with a dot grid, a light main
  button and no coloured glow.

### Fixed

- Messages above the sign-in form (such as "Password changed") showed as
  light boxes on the dark page; they now match it.
- On a phone the Google and GitHub buttons of the first sign-up step no
  longer break onto two lines.

## [0.12.1] - 2026-12-07

### Added

- A link to the home page shared in Telegram, Instagram, TikTok or a chat
  now shows a preview: a picture in the site's style with the title and a
  short description, in the visitor's language (English, Ukrainian,
  Russian, Polish).
- `/sitemap.xml` lists the public pages, `robots.txt` points to it, and the
  home page names its canonical address, so search engines find the pages
  faster.

## [0.12.0] - 2026-12-06

### Changed

- The home page is rebuilt to show the whole app before sign-up: the first
  screen asks for your main goal and each answer opens the plan questions,
  then a tour shows the ready plan, the Today screen, the weekly calorie
  budget, the sport tabs with their exercise icons, recovery and the
  Telegram bot, followed by short answers to common questions. It uses the
  app's own colours, fonts and dot-matrix numbers, works without scripts and
  keeps a start button within reach on a phone.
- Choosing a goal on the home page skips that question in the plan.
- `/app/welcome` and the logo inside the app now open this home page; the
  older in-app landing is gone.

## [0.11.3] - 2026-12-05

### Removed

- The database no longer keeps what only the old training load engine used:
  the load number of each workout, the old strength-test results with the
  running load total, and an unused fatigue record. Nothing has read or
  written them since 0.11.2.
- The privacy policy no longer lists strength tests among the training data
  it keeps. This only removes data, so nobody is asked to accept the policy
  again.

## [0.11.2] - 2026-12-05

### Changed

- The training part of the daily score counts the sets you did (20 sets give
  its full share) instead of the old load number. Past days are scored the
  same way, so a few of them may show a slightly different score.

### Removed

- The old training load engine, which the training model replaced, is gone
  from the code. Workouts no longer store its load number.
- `POST /api/training/strength-test`, which no screen has used since the
  strength test was removed, and the unused `performance`, `recovery` and
  `raw_performance` fields of `GET /api/training/analytics`.
- `internal_load` in the reply of `POST /api/training/sessions/complete`
  and of the `/api/dashboard/training` endpoints.

## [0.11.1] - 2026-12-05

### Changed

- The privacy policy says where the data is kept since the move to
  Amsterdam: on servers in the EU (Railway's in the Netherlands, Brevo's in
  France and Belgium) instead of the USA. It names the transfers outside the
  EU that remain: Railway is a US company, Brevo's support also works from
  the USA and India, and the bot's messages pass through Telegram.
- SendGrid is no longer listed in the policy: only Brevo sends the emails.
- The policy gives the real backup periods: daily copies for 30 days and
  monthly copies for 12 months, so deleted data can stay in a copy for up to
  12 months.
- These are corrections of facts, so nobody is asked to accept the policy
  again.

## [0.11.0] - 2026-12-04

### Added

- On a day with nothing logged, the Telegram bot sends a short reminder at
  20:00. After three such evenings in a row it goes quiet until you log
  something again.
- Every Monday at 09:00 the bot sends a summary of the past week: days with
  entries, food, workouts, weight, sleep and steps, showing only what you
  logged. A week with nothing logged gets one short note instead.
- Both messages have a button that stops them. They can also be turned off
  in Settings → Reminders, where the evening time can be changed.

## [0.10.0] - 2026-12-04

### Added

- The admin analytics page shows where new visitors stop before signing up:
  the landing page, each onboarding screen, sign-up and the first logged
  action. Only daily counts are kept, nothing about the person.
- The administrators get a Telegram message when the site hits a server
  error or a day passes without a database copy, and the admin page shows the
  last copy and has a button to send a test message.

### Changed

- The site, the bot and the database moved from California to Amsterdam, so
  pages answer about three times faster from Europe.

## [0.9.2] - 2026-12-04

### Added

- Your data is copied every day: the whole database is saved once a day,
  checked by restoring it, and kept for 30 days, with one copy a month kept
  for a year.

## [0.9.1] - 2026-12-04

### Fixed

- Training on a phone no longer runs past the right edge of the screen: the
  page keeps the same margin on both sides.
- A sheet now slides away when it closes instead of vanishing at once.
- Opening a sheet on a computer no longer shifts the page sideways as the
  scrollbar goes away.
- While a page loads for the first time, the navigation stays on screen
  instead of the whole window turning into a placeholder.
- On a tablet the side rail shows "Settings" and the first name in full
  instead of cutting them short.

## [0.9.0] - 2026-12-03

### Changed

- The main number of each page is a large dot-matrix figure with less text
  around it: the day's calories in Nutrition, what is left of the week's
  budget (in the warning colour when it is over), sleep hours and minutes in
  Recovery, the daily average in Steps, and the week's distance or time on a
  sport tab.
- The week's budget mentions the day's plan only when it differs from the
  usual day by 10 kcal or more.
- Steps show their figures in two columns on a phone, so the labels fit.

## [0.8.0] - 2026-12-03

### Added

- A weigh-in reminder from the Telegram bot. Settings turn it on with a time
  and the weekdays; the message comes in the interface language with a
  "Log weight" button that opens the bot's weight entry. It is not sent on a
  day the weight is already logged, without a connected Telegram or after
  logging out of the bot, and a reminder more than two hours late is dropped.
- The web process sends due reminders once a minute (a thread started from
  `gunicorn.conf.py`, like the email outbox). It needs `TELEGRAM_BOT_TOKEN` on
  the web service; without it nothing is sent.
- `GET /api/reminders` and `PUT /api/reminders/weigh_in`.

## [0.7.0] - 2026-12-03

### Added

- A weekly calorie budget. Nutrition shows the week's calories as one budget,
  Monday to Sunday: what is left of it, today's share and each day's intake.
  A day over its share is paid back by the days ahead and a day under leaves
  them more; today's share stays within 20% of its plan and never goes below
  1200 kcal. Days without entries count as planned.
- More calories on chosen days. A few weekdays can get a bigger share; the
  other days give up to 150 kcal each, so the week's total stays the same.
  It is set on the Nutrition page and in two new onboarding steps, which
  also show the plan's weekly calories.
- `GET /api/nutrition/budget`, and `big_days` on `POST /profile/onboarding`
  and in the account summary.

### Changed

- The seven-day calorie chart on Nutrition gives way to the week's budget;
  the weight trend stays.

## [0.6.0] - 2026-12-03

### Added

- Steps. A new page, `/app/steps`, keeps one number a day, entered by hand
  from a phone or a watch, and shows it over a week, a month, a year or a
  chosen period: the average, the total, the days at the goal, the best day
  and a chart with the goal as a line (one bar a day, or the average of each
  week or month for longer periods). Days without a record have no bar. The
  daily goal can be set and changed there.
- Steps on Today: a row with today's steps and the goal once they are
  logged, otherwise a "Steps" button; also in the "+" menu.
- `GET /api/steps?from=&to=` and `PUT /api/steps/<date>` (0 clears the day);
  a new `daily_steps` table, removed with the account.

## [0.5.0] - 2026-12-03

### Added

- Sport tabs in Training. Every sport chosen in the onboarding or with
  "+ Sport" gets its own tab next to Today, Plan and History (gym training
  stays in Today). A tab logs sessions with the date, the time and, for
  distance sports, the kilometres, and shows this week, a chart of the last
  eight weeks and the recent sessions, which can be deleted.
- `GET /api/sports/<sport>/activities`, `POST /api/sports/activities` and
  `DELETE /api/sports/activities/<id>`; a new `sport_activities` table,
  removed with the account and included in the data export.

## [0.4.0] - 2026-12-03

### Added

- A step-by-step start at `/app/start`, before any account: goal, sex, age,
  height, weight, how active the week is, sports, workouts per week and a
  daily step goal. A short "building your plan" screen leads to the plan:
  calories, protein, fat and carbohydrate by the same formula the account
  uses, the BMI and the chosen sports. Phone and desktop layouts.
- The sign-up and "complete your profile" forms fill themselves from those
  answers; after sign-in the step goal and the sports are saved to the
  profile (`POST /profile/onboarding`, two new profile columns).
- Every exercise in the catalogue (204) and every sport (26) has its own
  icon, so variants such as diamond, archer and plain push-ups look
  different. The icons show in the exercise picker, today's workout, the
  plan and the workout player.

### Changed

- The landing page buttons lead to the new start instead of the sign-up form.

## [0.3.3] - 2026-12-03

### Security

- Mako 1.3.12 → 1.4.2 (used by the database migrations), which closes a
  moderate Dependabot alert.

## [0.3.2] - 2026-12-03

### Added

- Settings show an "Administration" section with links to the product
  suggestions and the analytics, only to accounts in `ADMIN_EMAILS`.
- Both admin pages link back to the settings.

## [0.3.1] - 2026-12-03

### Added

- Short addresses `/login`, `/register` and `/signup` lead to the sign-in and
  registration pages instead of "Not Found".
- `/favicon.ico`, `/apple-touch-icon.png` and `/robots.txt` at the site root,
  so browsers, iOS and search engines stop getting 404.

### Changed

- The website runs one gunicorn worker with eight threads instead of two
  workers: the traffic fits easily, and the server keeps about 100 MB less
  memory on Railway.

### Fixed

- The landing, About, Demo, Contact and sign-in pages now draw Inter, the
  same typeface as the app, instead of whatever font the device has.
- About: the title no longer hides under the top bar, and on a phone the
  text keeps its side margins.
- Demo: exercises, meals, foods, habits, units and tooltips were in English
  in every language; they now follow the page language.
- Bot: when Telegram refuses the Today card in a chat, the bot sends its
  buttons in a plain message instead of nothing.

## [0.3.0] - 2026-12-02

### Added

- A user can suggest their own barcode product for the shared catalog
  (`POST /api/nutrition/products/<id>/submit`, at most 10 a day) and see its
  status (`GET …/submission`). The values are taken from the database as a
  snapshot; automatic checks only flag suspicious values for the reviewer.
  An approved product joins the catalog for everyone, unverified and without
  any link to its author.
- `/admin/submissions`: the owner reviews suggested products grouped by
  barcode (most people first, flags shown) and approves, corrects and
  approves, or rejects them with a reason.
- Creating a food for a scanned barcode offers "Suggest for the shared
  database" (off by default), and an own barcode food shows where its
  suggestion stands or a button to send one. In four languages.

### Changed

- The privacy policy describes suggested products.

## [0.2.2] - 2026-12-01

### Changed

- Each web worker runs 8 threads instead of 4, so the dozen API calls
  Today sends at once no longer wait in line.

## [0.2.1] - 2026-12-01

### Fixed

- The release builds of the Android and iOS apps pointed to a server
  address that is not NosiFit's; they now use the live one,
  `web-production-e18aee.up.railway.app`.
- The Android APK built by GitHub Actions now signs in to the live server
  instead of looking for a local one.

## [0.2.0] - 2026-12-01

Everything since the first beta (`v0.1.0-beta`, 30 September 2026).

### Added

- Android and iOS apps (`mobile/`): sign-in, the consent screen, Today
  (the day's score, training, nutrition and recovery), bottom tabs and the
  profile, in English and Ukrainian. A debug APK is built on every change
  to `mobile/`.
- Sign-in for the apps: `POST /api/v1/mobile/auth/login` returns a bearer
  token accepted by the whole API; `GET /mobile/auth/session` and
  `POST /mobile/auth/logout` complete it.
- The new interface under `/app`, built for phones first and opened after
  sign-in: daily logging from every screen, a colour for each module and
  a page backdrop.
- Weekly training plan: a location and equipment for each day, marking a
  day done, and a generated plan for Premium.
- Telegram bot: a Today card with quick entries for food and sleep, and
  the bot in English, Ukrainian, Polish and Russian.
- The privacy policy page and an explicit consent to processing health
  data; a download of one's own data.
- Step-by-step registration with one list of profile options.
- The versioned JSON API (`/api/v1`) with one error format and an OpenAPI
  description.
- An analytics dashboard for administrators.
- Version numbers: this changelog, a release on GitHub for every version,
  and the version in the settings, in `/healthz`, in the `NosiFit-Version`
  header of API responses and in the apps' profile.

### Changed

- Signed-in pages show their content 26-38% sooner on a phone: the page's
  code, language and data are requested together instead of one after
  another, and only the page's language is loaded.
- Pages and their files are cached and compressed (brotli first); server
  texts stay in the browser cache until they change.
- The dashboard heatmap loads in a few queries instead of about a
  thousand; the dashboard recommendation and the recovery day details
  analyse the training history once per request.
- Nutrition: diet quality, water and goals with their history, and new
  recommendations.
- English is the default language.
- Sign-in survives restarts and deploys; the logo leads to the home page;
  a picked exercise can be unpicked.

### Fixed

- Clients that accept only gzip received the website's files uncompressed.
- `/api/dashboard/today` read each meal's items with a separate query.
- Google and GitHub sign-in no longer depends on the case of the email.
- A bad date in the training day view answers 400 instead of 500.

### Security

- Closed guessing of emailed codes (email change, account deletion,
  Telegram disconnect), an open redirect on the consent page and a timing
  difference at sign-in that told which emails are registered.
- Password reset no longer signs in by itself and sends a notice.
- react-router updated to 8.5.3 for two security advisories; stricter
  checks of API input.

## [0.1.0] - 2026-09-30

The first beta, tagged `v0.1.0-beta`: training, nutrition and recovery
tracking with the daily dashboard, accounts with Google, GitHub and
Telegram sign-in, the Telegram bot, and English, Ukrainian, Polish and
Russian.
