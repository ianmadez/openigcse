# The OpenIGCSE Handbook

*A family guide to the study app. It covers every page, everyday use, and fixes for common problems.*

This handbook describes the app as it stands in December 2026. Read Chapters 1 and 2 once. Chapter 9 answers quick "how do I...?" questions. First-time setup is step
by step in **4.0** (the parent, do this first) and **3.0** (the learner's device, after that). Then use Chapters 3 and
4 to look up a page, Chapters 5 and 6 for the daily and weekly routine, and Chapter 7 when something goes wrong.

# Chapter 1: How the app is put together

## 1.1 The address

The app lives at **https://openigcse.vercel.app**. It works in any modern browser (Chrome, Edge, Safari, Firefox) on a
laptop, tablet or phone. Nothing needs installing, though you can add it to the home screen (see 2.5).

## 1.2 Two areas, one app

- **The learner area** is where studying happens: today's plan, lessons, papers, review and messages.
- **The parent area** is where the day is planned, papers are set and marked, and requests are answered. It always
  asks for the **parent PIN**, even on a device that is already signed in.

## 1.3 Where things are kept

Everything the household does (timetable, plans, answers, marks, messages, photos) is stored in one online database.
Any device that signs in sees the same up-to-date information. If a device breaks, nothing is lost.

## 1.4 Finding your way around

- **On a phone:** the main pages are in the tab bar at the bottom. Everything else is under **More**.
- **On a laptop or tablet:** the pages are listed in the sidebar on the left.
- **Top bar, on every page:** **Ask** (learner only, see 3.3), the bell for notifications, the sound switch and the
  light/dark switch.

## 1.5 Two promises the app keeps

1. **It never hides a failed save.** If something could not be saved, you see a red "Not saved" message with a
   **Try again** button. Nothing is silently lost.
2. **It never makes up syllabus content.** Every objective comes from the official Cambridge syllabus.

# Chapter 2: Signing in and devices

## 2.1 The parent account

The parent signs in at the sign-in page with an **email and password**, or asks for an **email link** and opens it on
the same device. One parent account looks after the household.

## 2.2 The parent PIN

The PIN (four to six digits) unlocks the parent area. Keep it private from the learner.

- **Five wrong tries in ten minutes** lock the parent area for ten minutes. Wait it out; that's the protection working.
- **To change it:** Parent area > **Settings** > **Guardian PIN**. Enter the current PIN and the new one.

## 2.3 The learner's device

The learner does not use an email. Their device is **paired** instead:

1. Parent: **Settings** > **Student devices** > name the device > **Generate pairing code**. A six-digit code appears,
   valid for a short time.
2. Learner's device: open the app, go to the **Pair** page (the sign-in page links to it) and type the code.
3. That device is now signed in as the learner and stays signed in.

**A lost or replaced device:** Settings > Student devices > **Revoke**. It is signed out the next time it opens the app.
Then pair the new one.

**Signed out on the same device?** No need to pair again. Settings > Student devices > **Get sign-in code** next to
that device (once; after that the code stays on screen). Tap the code to copy it, then type it on the **Pair** page on
that device. It signs straight back in. The code keeps working until the device is revoked.

![Student devices: 1 the device's sign-in code (tap to copy), 2 Revoke](images/parent-device-code.png)

## 2.4 Safety limits on signing in

Too many wrong passwords, email links or pairing codes in a short time are refused with "Too many attempts. Try again
in N minutes". Wait the stated time. This stops strangers guessing.

## 2.5 Adding the app to the home screen

- **Chrome or Edge:** the browser menu > **Install app**.
- **iPhone or iPad:** **Share** > **Add to Home Screen**. On an iPhone, notifications only work this way.

## 2.6 Notifications

Press the bell, then turn notifications on and allow them when the browser asks. The parent hears about requests and
messages. If notifications are refused, the bell still lists everything inside the app. **Quiet hours** (Settings)
keep the parent's phone silent at night; the bell still collects everything.

# Chapter 3: The learner's pages

## 3.0 Setting up the learner's device

Do this once, after the parent has finished 4.0. It takes about ten minutes, with the parent and learner together at
the study device.

1. **Parent, on your phone:** Parent area > **Settings** > **Student devices**. Type a name for the device (for example
   "Study laptop") and press **Generate pairing code**. Keep the six-digit code on screen.
2. **On the study device:** open **https://openigcse.vercel.app** in Chrome or Edge. On the sign-in page, follow the
   link to **Pair**, type the code and confirm. The device opens on **Today**, signed in as the learner, and stays
   signed in.
3. **Install it:** the browser menu > **Install app** (2.5). From now on, open OpenIGCSE from its own icon, not a
   browser tab.
4. **Notifications:** press the bell in the top bar > turn notifications on > **Allow**. The learner then hears when
   the parent replies or sends a message.
5. **Check the day:** Today should list the lessons for today (on a study day within a term). If it says there is
   nothing planned, see 7.4.
6. **Lock in:** press **Lock in** in the top bar. The app goes full screen. Try switching to another window: the app
   shows "You left the lesson", and the parent's phone gets "Left the study app" if it is a lesson period. Press
   **Back to work**. The learner presses **Lock in** at the start of every school day (4.11).
7. **Show the learner around:** Today (3.1), a lesson plan, **Ask** (3.3), **Messages** (3.6) and **Subjects** (3.8).

![Today on the study device: the day's lessons, each with its lesson plan](images/today.png)

## 3.1 Today

**What it's for:** the day's lessons, period by period. This is the page to open first every morning. Nobody has to
choose what to study: the app does it.

**What you see:**
- The date, a greeting, and how many lessons are on today and how many are done.
- **Due work:** homework, and any quiz or test whose day has come. The most urgent is first, and late work stays there
  until it is handed in.
- **Your lessons:** one card per period. Each card shows the lesson (one syllabus objective), the minutes, its status
  (Planned, In progress, Done, Skipped) and **Why this**, for example "Lesson 12 of 84, next in the syllabus".
- **Show the lesson plan** on each card opens a five-step plan: **Warm up** (remember last lesson), **Learn it** (a
  video or reading, with a link), **Practise** (a task matched to the objective's command word, such as Describe or
  Calculate), **Check yourself** and **Wrap up**. Each step has its minutes. The plan opens by itself once the lesson is
  started.
- **Extra practice:** quick checks on whatever needs attention most. Optional once the lessons are done.
- **New on Trivia:** the newest documentaries the parent has added.

**How to use it:**
1. Press **Start** on a lesson when you begin, and follow its plan.
2. Answer any quick checks: pick an option, then **Check answer**. A wrong answer goes into the mistake
   notebook by itself, and a new question on the same idea comes back from the next day.
3. Press **Finish** when done. The lesson counts and the course moves on.
4. Can't do it? Press **Skip** and choose a reason. A skipped lesson comes back the next day.
5. Use the up and down arrows to change the order within a period.
6. Lost? **I am stuck** tells the parent straight away. It costs nothing and never breaks the streak.

**How lessons are chosen:** a subject period teaches the next lesson in that subject's course, in syllabus order, like
a school. If a mistake is still open or a review is two or more days overdue, that is fixed first. A **Revision**
period picks whatever across all subjects needs it most.

**No internet?** Today still opens with the last plan the device saw. Start, Finish, Skip and study time are held on
the device and listed in a yellow banner ("2 changes are held on this device"). They are sent by themselves when the
connection returns, or press **Send now**. Checks and **I am stuck** need a connection.

> **How do I...?**
>
> - **A lesson keeps coming back.** It was skipped or never finished. A lesson only moves on when the learner presses **Finish** on Today (or works through it on the lesson page). Finish it and the next lesson follows.
> - **Skip a lesson for today.** **Today** > **Skip** on the card > choose a reason. It comes back next time that subject is on.
> - **Change the order within a period.** **Today** > the up and down arrows on the cards.
> - **Let the learner ask for help without stopping.** **I am stuck** on the lesson card, or **Ask** > help. Neither breaks the streak.
> - **Work with no internet.** Today keeps working on the device. Start, Finish, Skip and study time are held and sent later; press **Send now** once the connection is back (3.1).

## 3.2 Timetable

The learner's week: each day's blocks with their times and subjects. It's read-only; the parent edits it (4.6).

![The learner's timetable for the week](images/timetable.png)

## 3.3 Ask (the button in the top bar)

**What it's for:** asking the parent for something without leaving the work.

1. Press **Ask**.
2. Choose one: a break, more time, swapping two periods, a day off, help, or checking work.
3. Add a note if you like, then **Send**.
4. "Your parent has been told" appears. Press **Back to work**.

The answer arrives on screen within seconds. An approved break shows a countdown, and the period timer waits until it
ends.

## 3.4 Assessments

**What it's for:** homework, quizzes and papers the parent has set. Homework has no timer: start it, stop, come back, and
press **Hand in** when it is finished. The steps below are for a timed paper.

1. Open **Assessments** and choose the paper. ("Waiting for marks" means it is handed in and not marked yet.)
2. Press **Start**. The clock begins.
3. Type each answer. Use **Add a photo of your working** for written work. Answers save themselves every 10 seconds
   ("Saved at 10:43").
4. Need longer? **Ask for more time** sends a request for 20 more minutes.
5. Press **Hand in** and confirm. When the time runs out, the paper hands itself in.
6. After marking, open it again to see the marks and the parent's feedback.

## 3.5 Review

Two tabs:
- **Due for review:** objectives studied before that are due to be recalled now, timed so they come back just before
  they would be forgotten. A right answer pushes a card further out; a wrong one brings it back sooner.
- **Mistake notebook:** every lost mark (homework, quizzes, assessments) and every wrong quick check, put there
  automatically. Each comes back as a **different question on the same idea**. Three right answers on three different days
  clear it, and the questions get harder along the way; a miss brings an easier one the next day. For written work, first
  answer the question again and send it to a parent.

The number on each tab says how many are waiting. Clearing these is the quickest way to win marks back.

![Review: the reviews and mistakes due](images/review.png)

## 3.6 Inbox (Messages)

Chat with the parent: text, a photo or a voice note. It shows read receipts and when the other person is typing.

## 3.7 Evidence

Send work for the parent to check: give it a title, then attach a photo or PDF (**Take a photo** on a phone), or type
it. The parent approves it or asks for a correction.

## 3.8 Subjects, Plan and Progress

- **Subjects:** each subject is a course. The list shows how far through each one the learner is and whether the pace
  will finish before the exam. Open a subject to see its **units** (the syllabus topics) and numbered **lessons** in
  order, with ticks on the ones done, the **Next** lesson and its full lesson plan.
- **Plan:** how the term is laid out, week by week.
- **Progress:** a syllabus map coloured by how well each part is known, minutes studied against the plan, and the next
  exam.

![Subjects: each one a course, with lessons in order](images/subjects.png)

## 3.9 Trivia

Documentaries with questions, just for fun. Not counted towards progress. New ones also show on Today.

## 3.10 Lessons

Every lesson has its own page. Open it from **Subjects** (tap any lesson), from the **Next** lesson on a course, or
with **Open full lesson** on Today. A lesson is one page that runs top to bottom, like a Khan Academy lesson:

1. **Watch:** a short video from a trusted exam channel, cut to the part that matters.
2. **Read:** the lesson notes first, then the matching pages from your textbooks. Tabs switch between books.
   Scanned books show the printed page as a picture; tap it to open it full size.
3. **Try:** a task to do on paper, the textbook's own exercises, and (for Maths) real past-paper questions with their
   paper number and marks.
4. **Check:** quick questions without notes. These are what count towards mastery.
5. **Up next:** the previous and next lessons.

The bar down the side (along the top on a phone) shows which part you are on. The timer at the top records the lesson
like **Start** and **Finish** on Today.

Notes marked **Draft** have not been checked by a parent yet. They are still safe to learn from.

![A lesson: the objective, the timer and the five parts down the side](images/lesson-top.png)

![Lesson notes: explanation, a diagram, a worked example, common mistakes and an exam tip](images/lesson-notes.png)

![Read: the textbook pages for the lesson, one tab per book](images/lesson-textbook.png)

![Check: answer without notes; wrong answers can go to the mistake notebook](images/lesson-check.png)

> **How do I...?**
>
> - **Go back over an old lesson.** **Subjects** > the subject > tap the lesson. Every lesson stays open, ticked or not.
> - **See what is coming next in a subject.** **Subjects** > the subject. The **Next** lesson is marked, and the lessons after it are listed in order.
> - **A textbook page is hard to read.** Tap the page to open it full size, or switch to another book's tab. A parent can **Pin** the better passage so it comes first (**Library** > the book > **Pin**).

# Chapter 4: The parent's pages

Open **Parent area** in the menu and enter the PIN.

## 4.0 Setting up as a parent

Do this first, on your own phone or laptop. Allow about half an hour. Everything can be changed later.

1. **Create the account:** open **https://openigcse.vercel.app**, sign up with your email and a password, and confirm
   the email if asked.
2. **Onboarding** opens by itself. It has four steps:
   1. **Household:** the household name, country and time zone (pick from the list; choosing the country fills the
      time zone in), your name, and a **parent PIN** of four to six digits. Keep the PIN from the learner.
   2. **Learner:** their name, stage (year), candidate type and the exam series they are aiming for.
   3. **Calendar:** three terms are filled in from today. For each, check the **First day** and **How long** in weeks;
      the last day is shown for you. Exam weeks are optional ("Week 6"). Tick the **Study days** and set the **Daily
      study cap** in minutes.
   4. **Subjects:** tick the core subjects and an elective. The entry routes that will be used are listed; check them.
   Press **Finish**. The app shares the week's study time between the subjects and builds the first term's timetable.
3. **Overview > Getting set up:** work down the checklist. Anything ticked is done.
   - **Term dates** and **Subjects:** already done by onboarding. Open the **Term planner** (4.7) to adjust weekly
     minutes or a target grade per subject.
   - **The school week:** if it is not ticked, press **Build it for me**. Then open **Timetable** (4.6) and look over
     the week; drag anything you want moved.
   - **The study device:** pair it (3.0).
   - **Quick checks (optional):** import a batch of questions with the AI prompt (4.8). Lessons work without them.
   - **Trivia (optional):** paste a documentary's YouTube link (4.12).
4. **Notifications on your phone:** install the app (2.5), then the bell > turn notifications on > **Allow**. This is
   how requests, "Left the study app" and the end-of-day summary reach you. Set **Quiet hours** in Settings if you
   like.
5. **Check Live** (4.2) once the study device is paired: it should show the device as Online.

![The parent Overview, with the Getting set up checklist](images/parent-overview.png)

## 4.1 Overview

The front page. At the top, **Getting set up** lists the few things only a parent decides (term dates, subjects, the
school week, the study device, and optionally questions and trivia), ticks what is done and links to the rest. If the
week has no timetable yet, **Build it for me** lays one out in one press. Below that, **Homework** lists
the subjects on today's timetable: what is set and when it is due, what is late, what to mark, and a **Set homework**
button for any subject with none. It works in the morning or when the lessons are done. **Where each course is** shows
each subject's lesson number and whether it is on track for the exam, then new requests and work to check.

## 4.2 Live

**What it's for:** seeing what the study device is doing right now and acting on it.

- **Study device:** Online or Offline, last seen (time and page), the current period, task and timer, today's planned
  minutes done, and whether the app is on screen.
- **Remote actions:** **Unlock 15 min**, **Unlock 30 min**, **Lock now**, **End the school day**, and a box to
  **Send to screen** a short message. (The study device runs Windows Home, so these show as a status; the real guard is
  **Lock in**, 4.11.)
- **Requests:** each ask from the learner appears the moment it's sent. Answer with one tap: for a break, **5 min**,
  **10 min**, **15 min** or **Not now**. Add a reply if you like. "No open requests" means everything is answered.

![Live: the study device, remote actions and requests](images/parent-live.png)

> **How do I...?**
>
> - **Give a break straight away.** Answer the request on **Live** or on the phone notification: **5 min**, **10 min** or **15 min**. The period timer waits until the break ends.
> - **Send a quick note to the study screen.** **Live** > **Send to screen** > type it > send.
> - **See whether he is working right now.** **Live**: online or offline, the current period and task, the timer and whether the app is on screen.
> - **Finish the school day early.** **Live** > **End the school day**.

## 4.3 Inbox (Messages)

The household chat, the same as the learner's side.

## 4.4 Marking desk

**What it's for:** marking handed-in papers.

1. **To mark** lists papers waiting. Choose one.
2. Each answer appears beside the model answer and the marking guide.
3. Press the mark for each question (**0**, **1**, **2** and so on). Add a note for the learner if useful.
4. Any marks taken off create mistakes in the learner's notebook automatically. **Mistake notebook** below shows how
   close each is to fixed (0 to 3 steps) and lets you change the reason.
5. Add **Overall feedback** if you like, then **Save marks**. "Marked: 2 of 2" confirms it, and the paper moves out of
   To mark.

The save is all or nothing: marks, mistakes and progress are recorded together, or nothing is and a "Not saved"
message says why.

![The marking desk](images/parent-marking.png)

**Corrections.** When the learner rewrites an answer, it waits on the parent home page under **Corrections to accept**,
beside the first answer and what the marks wanted. **Accept** it, or **Send back with a note**.

> **How do I...?**
>
> - **Change why a mistake was made.** **Marking desk** > **Mistake notebook**.
> - **Leave a comment on a whole paper.** **Marking desk** > **Overall feedback** before **Save marks**.
> - **Give more time in a paper.** The learner presses **Ask for more time** in the paper; approve it on **Live**. It adds 20 minutes.

## 4.5 Assessments

**What it's for:** setting homework, quizzes, tests and past papers.

**Set some work (the quick way):**
1. Press the **subject**. Everything else fills itself in from the lessons already taught.
2. Choose **Homework**, **Weekly quiz** or **Monthly**.

| | Covers | Marks | Wanted |
| --- | --- | --- | --- |
| Homework | The latest one or two lessons | 10, about 20 minutes, no timer | The next study day, so Monday if set on a Friday |
| Longer homework | The latest three or four lessons | 20, about 40 minutes, no timer | Monday |
| Weekly quiz | This week's lessons, plus two older weak ones | 20 in 30 minutes | Friday |
| Monthly | The last four weeks, plus four older weak ones | 40 in 60 minutes, half of it exam level | The last Friday of the month |

3. For homework, press another day if you like: tomorrow, the day after, Monday or next week. Any date from today on
   works. The title and minutes can be changed too.
4. **Questions** shows how many marks are ready. Questions already in your bank, and not used before, go on by
   themselves. If some are missing, press **Copy the prompt**, send it to Claude or ChatGPT, and paste the whole reply
   back. The prompt already says which lessons, how many questions, how many marks and how hard.
5. The new questions appear with their answers. Skim them: a wrong answer key is worse than none.
6. Press **Set it**. Homework goes to **Due work** on the learner's Today page; a quiz goes onto its day.

**Build one by hand** is for topic tests, exams and past papers: fill in the details, add questions with **Add** or
**Auto-pick 10 weakest** (it only picks from lessons already taught), press **Save**, then **Schedule**. Tick **Make the
date an exam day** to replace that day's normal timetable. A date that has passed is refused.

**Delete** removes a paper that hasn't been sat.

> **How do I...?**
>
> - **Set homework or a weekly quiz.** **Assessments** > the subject > **Homework**, **Weekly quiz** or **Monthly** > **Set it**. What it covers, the title, the date and the bank questions are already filled in (4.5).
> - **An exam on a date instead of normal lessons.** **Assessments** > the paper > **Schedule** > tick **Make the date an exam day**. That day's timetable is replaced by the paper (4.5).

## 4.6 Timetable

**What it's for:** the school week. The learner's Today page is built from it. You never choose lessons here: each
subject period automatically gets that subject's next lesson.

- **Build the week for me:** lays out 40-minute lessons for every subject, spread across the study days, with a break
  after every two lessons and one revision period a week. It uses each subject's weekly minutes and the term's study
  minutes a day, study days and start time (all set in the Term planner, 4.7). Pressing it again replaces the week.
  Onboarding does this for you the first time.
- **Add a block:** choose a chip (a subject, **Revision**, **Break**, **Free study**, **Assessment**), then click the
  grid where it should go. On a phone, tap **Add** and pick a start time.
- **Change a block:** drag it to move it, or drag its bottom edge to resize it. On a phone, tap or press and hold it to
  change its day and times. With a keyboard, the arrow keys move a selected block, Shift plus arrows resize it, and
  Delete removes it.
- **Copy Monday to weekdays** fills Tuesday to Friday from Monday. **Clear week** empties the grid.
- **Build today's plan** turns today's blocks into the learner's lessons. Today does this by itself on first open, so
  you only need it after changing today's timetable.
- **Weekly minutes** compares each subject against its allocation. **Daily load** warns when a day goes over the cap.
- **Calendar exceptions:** for one date that's different (a **Holiday**, **Sick day**, **Half day**, **Exam day**,
  **Ramadan schedule** or **Custom**), pick the date and type, add a reason, set the study minutes, decide whether to
  **Keep the streak**, and press **Add override**. This replaces the week for that date only.

![The parent timetable, with Build the week for me](images/parent-timetable.png)

> **Giving a subject more time.** There are three levers, and they do different things:
>
> 1. **More lessons a week** (gets through the course faster): Term planner > raise the subject's **weekly minutes**
>    by 40 for each extra lesson > **Save plan** > Timetable > **Rebuild the week for me**.
> 2. **More study time every day** (room for those lessons): Term planner > **Study minutes a day**, for example 120
>    to 160 > **Save plan** > **Rebuild the week for me**. 120 minutes is three 40-minute lessons; 160 is four.
> 3. **A longer lesson** (same lesson, more time on it): Timetable > drag the block's bottom edge.
>
> If a subject says **Behind** on the Overview, use 1, and 2 if the days are already full.

> **How do I...?**
>
> - **Make one period longer without changing the rest.** **Timetable** > drag the bottom edge of the block down. On a phone, tap and hold the block and change its end time. It is still one lesson, with more time on it.
> - **Move one lesson to another time.** **Timetable** > drag the block. On a phone, tap and hold it and change the day and times. With a keyboard, select it and use the arrow keys.
> - **Use the same timetable every weekday.** **Timetable** > lay out Monday > **Copy Monday to weekdays**.
> - **Start the week from scratch.** **Timetable** > **Clear week**, then add blocks by hand, or press **Rebuild the week for me**. Rebuilding replaces the whole week.
> - **A change to today's timetable is not showing on Today.** **Timetable** > **Build today's plan**. Today builds itself only once a day, so a change made after that needs this button.
> - **A holiday, a sick day or a trip.** **Timetable** > **Calendar exceptions** > pick the date > **Holiday** or **Sick day** > a reason > tick **Keep the streak** if the day should not break it > **Add override**. Only that date changes.
> - **A short day just once.** **Calendar exceptions** > **Half day** > set the **study minutes** for that day > **Add override**.
> - **Ramadan, or a different routine for a few weeks.** Add a **Ramadan schedule** exception for each date, with that day's study minutes. For a long stretch it is quicker to change **Study minutes a day** in the Term planner, rebuild, and change it back afterwards.

## 4.7 Term planner

Terms and subjects. For each term, pick the **First day** and **How long** (in weeks); the last day is worked out and
shown, for example "Runs Mon 11/01/2027 to Fri 02/04/2027". Mid-term and end-of-term exams are chosen as a week of the
term ("Week 6"), not a date. **Add a term** starts the new one two weeks after the last one ends. Dates are shown as
DD/MM/YYYY; you can type them or pick them from the calendar. Below the terms, tick the subjects, their entry route,
weekly minutes and target grade.

Each term also has its own **Study minutes a day** (the hint shows how many 40-minute lessons that is), **School day
starts at**, and **Study days** (tap a day to switch it on or off). Press **Save plan**, then go to **Timetable** and
press **Rebuild the week for me** so the week is laid out with the new numbers. A new term copies these from the term
before it.

![Term planner: 1 minutes a day, 2 start time, 3 study days](images/parent-term-day.png)

![The term planner: first day and number of weeks](images/parent-term-planner.png)

> **How do I...?**
>
> - **Change how many minutes he studies a day (for example 120 or 180).** **Term planner** > the term > **Study minutes a day** > **Save plan**. Then **Timetable** > **Rebuild the week for me**. The hint under the box shows how many 40-minute lessons that makes (120 minutes is 3 lessons a day). Do it for each term that should change (4.7).
> - **Add Saturday (or any other day) lessons.** **Term planner** > the term > **Study days** > tap **Sat** so it is highlighted > **Save plan** > **Timetable** > **Rebuild the week for me**.
> - **Start the school day later.** **Term planner** > **School day starts at** > pick the time > **Save plan** > **Rebuild the week for me**.
> - **Change a term's dates.** **Term planner** > **First day** and **How long** > **Save plan**.
> - **Mark the mid-term or end-of-term exam week.** **Term planner** > pick the week ("Week 6") > **Save plan**.
> - **Add the next term.** **Term planner** > **Add a term**. It starts two weeks after the last one and copies its minutes a day, study days and start time.
> - **Add or drop a subject.** **Term planner** > tick or untick it > **Save plan**. Leave **Use these subjects for every term** ticked to change every term at once. Then **Rebuild the week for me**.
> - **Change the target grade or exam series.** **Term planner** > the subject's **target grade** and exam series > **Save plan**.

## 4.8 Questions

The household's question bank. Each question is tagged to a syllabus objective, and a multiple-choice question becomes
that lesson's quick check on Today. Lessons work without any questions, so this is optional.

**Adding questions in bulk (the quick way):**
1. Choose a subject. The prompt covers the last three lessons taught and the next three. Filter to a topic to cover that
   topic instead.
2. Open **Add questions in bulk**, choose how many per objective and what kind, and press **Copy prompt**. The prompt
   lists the real syllabus objectives with their codes.
3. Paste it into Claude or ChatGPT and send. Skim the answers it writes.
4. Paste the whole reply back into the box (or choose the .csv file) and press **Check the file**. Problems are listed
   by line; rows that are fine are ready.
5. Press **Import**. Tick **Also turn them into a draft quiz** to get a quiz you can publish from **Assessments**.

**Blank template** downloads a spreadsheet with one row per objective in view, for anyone who prefers to type. Any
row without a prompt is skipped. You can still write a single question with **New question**.

![Questions, with Add questions in bulk](images/parent-questions.png)

> **How do I...?**
>
> - **Turn a batch of new questions into a quiz.** **Questions** > **Add questions in bulk** > ... > tick **Also turn them into a draft quiz** before **Import**. The quiz waits in **Assessments**, ready to schedule.
> - **Add one question by hand.** **Questions** > **New question**.
> - **Set homework or a weekly quiz.** **Assessments** > the subject > **Homework**, **Weekly quiz** or **Monthly** > **Set it**. What it covers, the title, the date and the bank questions are already filled in (4.5).

## 4.9 Progress

Coverage per subject, the assessment average, how well reviews are kept up, and a readiness estimate. The estimate is
a guide, not an official prediction.

## 4.10 Curriculum

The imported Cambridge syllabuses. You use it when the learner moves to a new syllabus edition: confirm the links
between old and new objectives, then press **Move progress** so earlier work carries over. See
syllabus-pdfs.md (docs/syllabus-pdfs.md).

## 4.11 Focus

Session length and allowed hours for the study device. They are not enforced yet: the study device runs Windows Home, which has no kiosk lock.

**Lock in (soft lock):** on the study device, press **Lock in** at the top of the screen at the start of the day. The
app goes full screen. If the learner switches to another window or tab, or leaves full screen, the app shows "You left
the lesson" until they press **Back to work**, and during a lesson period you get a "Left the study app" notification
(at most once every 5 minutes). It cannot stop the browser being closed; **Live** shows the device as Offline then.

## 4.12 Trivia

Documentaries with questions. Press **New module** and paste the YouTube link: the title, channel, length and
description fill themselves in. For the questions, open **Paste from a spreadsheet**, press **Copy AI prompt for this
video**, paste it into Claude or ChatGPT (it may ask you for the video's transcript), then paste its reply back and
press **Add these checkpoints**. Published modules show on the learner's Trivia page and on Today.

## 4.13 Settings

- **Learner profile:** name, year group, candidate type and target exam series.
- **Household region:** country and time zone. "Today" is worked out in this time zone.
- **Guardian PIN:** change the PIN (2.2).
- **Student devices:** pair a device or revoke one, and copy a paired device's sign-in code if the learner is signed
  out (2.3).
- **Quiet hours:** when the parent's phone stays silent.
- **Household data:**
  - **Download household data** saves one file with every timetable, plan, mark, message and request, plus links to
    each photo and voice note (the links last seven days). The parent account must be signed in on that device.
  - **Delete household** removes the learner, every record, every file and every account, permanently. It needs the
    PIN and the word DELETE typed out. Download the data first.

> **How do I...?**
>
> - **The learner was signed out on his own device.** **Settings** > **Student devices** > **Get sign-in code** (or tap the code already shown to copy it) > type it on that device's **Pair** page (2.4).
> - **A new or replacement device.** **Settings** > **Student devices** > **Revoke** the old one > pair the new one with a fresh code (2.3).
> - **Change the parent PIN.** **Settings** > **Guardian PIN** (2.2).
> - **Stop notifications at night.** **Settings** > **Quiet hours**. The bell still collects everything.
> - **Keep a copy of everything.** **Settings** > **Download household data**.

## 4.14 Student view

**Student view** in the parent menu opens the learner's pages, to see what they see.

## 4.15 Library (the textbooks)

**Library** in the parent menu shows every book the lessons use, grouped by subject, with how many lessons each one
feeds.

- **To look at a book:** tap it. The book's page lists every part of it that is attached to a lesson: the lesson, the
  pages, whether it is reading or exercises, and its state (**Shown**, **Pinned**, **Hidden** or **Also in library**).
- **To read the pages:** tap the lesson's name. The lesson opens at Read or Try, showing the pages exactly as the
  learner sees them. Only the pages that match lessons are kept, so there is no reader for a whole book.
- **Pin** puts a passage first in its lesson. **Hide** takes it away from the learner. Both can be undone.
- **To add a book:** under **Add a book**, choose the PDF, check the title, pick the subject and the kind (textbook,
  workbook, notes, exam guide, past papers), then press **Add to library**. Keep the tab open: the pages are read on
  your device (scanned pages take longer), matched to the subject's lessons, and the matching pages saved as pictures.
  New pages join each lesson as **Also in library**; nothing already there changes.
- **To remove a book you added:** the bin button beside it. Only what that book added goes.

![Library: add a book, and every book by subject](images/parent-library.png)

![A book: which pages go with which lesson, with Pin and Hide](images/parent-library-book.png)

> **How do I...?**
>
> - **Remove a textbook passage that does not fit the lesson.** **Library** > the book > **Hide** next to that lesson. **Show** brings it back.
> - **A textbook page is hard to read.** Tap the page to open it full size, or switch to another book's tab. A parent can **Pin** the better passage so it comes first (**Library** > the book > **Pin**).

## 4.16 Lesson notes

**Lesson notes** lists the teaching notes written for lessons, grouped by subject and unit. New notes arrive every two
weeks for the lessons coming up next. Each one is marked **Draft** until approved.

1. Tap **Read it on the lesson page** to read a note where the learner sees it.
2. Press **Approve**, or **Approve all drafts** for a whole unit once you have spot-checked a few.
3. **Back to draft** undoes an approval.

![Lesson notes: drafts by unit, with Approve and Approve all](images/parent-notes.png)

# Chapter 5: A normal school day

Who does what, and when, on an ordinary day.

| When | Learner | Parent |
| --- | --- | --- |
| Before school | | Nothing to prepare: Today builds itself. Glance at **Live** if you like. |
| Each period | **Today**: Start, follow the lesson plan, Finish | Answer requests on **Live** or the phone notification |
| A break | **Ask** > break > Send, then wait for the answer | Tap **10 min** (or 5, 15, Not now) |
| A quiz | **Assessments** > Start > answer > Hand in | Schedule it the day before (4.5) |
| After school | Clear **Review** | **Marking desk**: mark anything handed in |
| End of day | Do the **Due work** on Today | **Overview** > **Homework**: set it for each subject taught, then **Live** > **End the school day** |

# Chapter 6: A normal week and term

- **Weekly:** set a **Weekly quiz** for Friday in the subjects taught that week (4.5). Mark it within a day or two so the review schedule
  stays accurate. Glance at **Progress**.
- **Monthly:** set a **Monthly** assessment; it lands on the last Friday.
- **When a day is different:** add a calendar exception (4.6). Don't redraw the week.
- **Each term:** check the term's dates in the **Term planner**, and the **Where each course is** panel on the
  Overview. If a subject says **Behind**, give it more weekly minutes and press **Rebuild the week for me**.
- **Questions:** once a topic is under way, import a batch of questions for it with the AI prompt (4.8).
- **Each year:** when the learner moves up, follow syllabus-pdfs.md (docs/syllabus-pdfs.md) and **Curriculum** (4.10).

# Chapter 7: Fixing problems

Work down the list for the symptom you see. Most fixes are "refresh, check, try again". If nothing here works, note
the page, the time and the exact message, and ask Ian.

## 7.1 First steps for anything

1. **Refresh the page** (pull down on a phone, or F5).
2. **Check the internet** on that device. Another website should open.
3. **Check the app itself:** open **https://openigcse.vercel.app/api/health**. `"ok":true` means the app and database
   are running. Anything else, or no answer, means the service is down. Wait ten minutes, then tell Ian.
4. **Sign out and back in.**

## 7.2 Signing in

| What you see | What it means | What to do |
| --- | --- | --- |
| "That email and password do not match an account" | Wrong email or password | Check for typos, or use the email link instead |
| "Too many attempts. Try again in N minutes" | The safety limit (2.4) | Wait the stated minutes |
| The email link opens on the wrong device or says it did not work | Links work once, on one device, for a short time | Request a new link on the device you want to use |
| "That code has expired or is not valid" when pairing | The pairing code is old or was already used | Generate a new code in Settings |
| The learner's device was signed out | It was signed out, or revoked | Type its sign-in code on the Pair page (2.3); if it was revoked, pair it again |
| "Sign-in is unavailable right now" | The sign-in check couldn't reach the database | Wait a minute and try again; then check 7.1 step 3 |

## 7.3 The parent area

| What you see | What to do |
| --- | --- |
| The PIN is refused | Check the digits. After five wrong tries, wait ten minutes (2.2) |
| PIN forgotten | Ask Ian; it can be reset in the database |
| "Unlock the parent area first" | Enter the PIN again; the unlock expires after a while |
| "Sign in with the guardian account to save" | This device only used the PIN. Sign in with the parent email, then try again |

## 7.4 Today and the plan

| What you see | What to do |
| --- | --- |
| "Nothing timetabled today" | Parent: Overview > **Build it for me**, or Timetable > **Build the week for me** |
| A subject shows the same lesson every day | It has not been finished. Press **Finish** at the end of the lesson so the course moves on |
| "Lesson N of 0" or no lessons in a subject | Its syllabus is not imported. Parent: Curriculum page |
| Today's tasks are wrong after changing the timetable | Parent: press **Build today's plan** again |
| The wrong day or date | Settings > Household region: check the time zone |
| A yellow banner, "changes are held on this device" | Normal offline behaviour. Reconnect, or press **Send now** |
| "Not saved when the connection came back" | The database refused that change. Read the reason and do it again by hand |
| "No checkpoint is written for this objective yet" | Normal. Add a multiple-choice question for that objective in **Questions** |

## 7.5 Saving anything

A red **"Not saved. …"** line with **Try again** means that change was **not** recorded.
1. Press **Try again**.
2. Still failing? Read the message: it usually says what is wrong (a missing field, a wrong PIN, no connection).
3. Check 7.1. Your typing is kept, so nothing needs re-entering.

## 7.6 Requests, messages and Live

| What you see | What to do |
| --- | --- |
| A request never arrives on Live | Refresh Live. Check that the learner saw "Your parent has been told" |
| Live says the device is Offline | The learner's device is off, asleep or without internet |
| No notifications | Turn them on from the bell (2.6). On an iPhone, add the app to the home screen first. Check quiet hours |

## 7.7 Papers and marking

| What you see | What to do |
| --- | --- |
| The learner can't find a paper | It's still a draft. Parent: open it, **Save**, then **Schedule** |
| "That date has passed" | Choose today or a later date |
| "Pick a date and save before scheduling" | Fill in **Date**, press **Save**, then **Schedule** |
| "Add at least one question and save before scheduling" | Add a question, **Save**, then **Schedule** |
| A paper says "Waiting for marks" | Parent: mark it on the **Marking desk** |
| A mark was entered wrongly | Open the paper on the Marking desk again, change the mark, **Save marks**. Every change is recorded in the audit log |

## 7.8 Videos

| What you see | What to do |
| --- | --- |
| A video won't play | Check the internet. Some videos can't be embedded by their owner; choose another in Trivia or the lesson |
| "Videos play through YouTube" under the player | Required by YouTube's terms. Nothing to do |
| A lesson has no video | No video from a trusted exam channel matched it. Use **Search YouTube** under Watch, or the notes and textbook |
| A textbook page is hard to read | Tap the page to open it full size, or try another book's tab. A parent can pin the better one in **Library** |

## 7.9 When to call Ian

- `/api/health` doesn't say `"ok":true` for more than ten minutes.
- The same "Not saved" message comes back after Try again, on a good connection.
- Anything shows another family's data (it never should).
- Before using **Delete household**.

The database is backed up every night, and a backup can be restored if something is deleted by mistake.

## 7.10 Reporting a problem

Both the learner and the parent can report a problem from inside the app. At the bottom of the menu, under **Parent
area** (or **Student view**), press **Report a problem**. On a phone it is in **More**.

- **Kind of problem:** broken, wrong content, looks wrong, too slow, an idea, or other.
- **In one line:** a short summary. It becomes the email subject.
- **What happened:** the steps, and what you expected instead.
- **Email (optional):** fill it in if you want a reply.
- **Send report** (or Ctrl + Enter). The page you came from, the browser and the screen size are attached
  automatically.

If the report does not send, the reason stays on screen and the button says **Try again**. What you typed is kept,
even after a refresh, so nothing is lost while offline. After sending, **Back to where I was** returns to the page you
were on.

**Following up.** The page has three tabs: **New report**, **Open issues** and **Resolved**. The learner and the parent see
the same reports, earliest first. In the parent area each report has **Mark resolved**, and a resolved one has **Reopen**.
The reply email is not shown in these lists.

![Report a problem: 1 in the menu, 2 kind, 3 one line, 4 what happened, 5 email, 6 Send](images/report-problem.png)

# Chapter 8: Words used in the app

- **Objective:** one line of the Cambridge syllabus, such as "the concept of scarcity".
- **Mastery:** how well an objective is known, from 0% to 100%. The target is usually 70%.
- **Checkpoint:** a quick multiple-choice question at the end of a lesson.
- **Review (spaced review):** bringing an objective back just before it would be forgotten.
- **Mistake notebook:** the list of mistakes to fix, with reasons.
- **Period / block:** a slot in the timetable.
- **Override / calendar exception:** a change to one date only.
- **Entry route / tier:** Core or Extended, where Cambridge offers both.
- **Exam series:** the exam session being aimed for, such as June 2028.
- **Pairing:** connecting the learner's device with a six-digit code.
- **Revoke:** cutting off a device.
- **Audit log:** a record of parent actions (unlocks, approvals, marks) that nobody can edit.
- **Lesson page:** one page per objective with Watch, Read, Try, Check and Up next.
- **Lesson notes:** teaching notes for a lesson; **Draft** until a parent approves them.
- **Passage:** the pages of a book attached to a lesson, either for reading or as exercises.
- **Pin / Hide:** a parent's choice to show a passage first, or not at all.

# Chapter 9: Quick how-tos

Short answers to "how do I...?" for the small jobs that are easy to forget. Each one names the page and the button, and points to the full section.

## 9.1 Time and the timetable

**Change how many minutes he studies a day (for example 120 or 180).** **Term planner** > the term > **Study minutes a day** > **Save plan**. Then **Timetable** > **Rebuild the week for me**. The hint under the box shows how many 40-minute lessons that makes (120 minutes is 3 lessons a day). Do it for each term that should change (4.7).

**Give a subject more time.** **Term planner** > **Subjects and entry routes** > raise that subject's **weekly minutes** (40 minutes is one more lesson a week) > **Save plan** > **Timetable** > **Rebuild the week for me**. If the day is already full, raise **Study minutes a day** too, or the extra lesson has nowhere to go.

**Make one period longer without changing the rest.** **Timetable** > drag the bottom edge of the block down. On a phone, tap and hold the block and change its end time. It is still one lesson, with more time on it.

**Add Saturday (or any other day) lessons.** **Term planner** > the term > **Study days** > tap **Sat** so it is highlighted > **Save plan** > **Timetable** > **Rebuild the week for me**.

**Start the school day later.** **Term planner** > **School day starts at** > pick the time > **Save plan** > **Rebuild the week for me**.

**Move one lesson to another time.** **Timetable** > drag the block. On a phone, tap and hold it and change the day and times. With a keyboard, select it and use the arrow keys.

**Use the same timetable every weekday.** **Timetable** > lay out Monday > **Copy Monday to weekdays**.

**Start the week from scratch.** **Timetable** > **Clear week**, then add blocks by hand, or press **Rebuild the week for me**. Rebuilding replaces the whole week.

**A change to today's timetable is not showing on Today.** **Timetable** > **Build today's plan**. Today builds itself only once a day, so a change made after that needs this button.

**Make the rebuilt week match what you changed.** Rebuild always uses what is saved in the **Term planner**: each subject's weekly minutes, the study minutes a day, the study days and the start time. Change those first, then rebuild.

## 9.2 Days that are different

**A holiday, a sick day or a trip.** **Timetable** > **Calendar exceptions** > pick the date > **Holiday** or **Sick day** > a reason > tick **Keep the streak** if the day should not break it > **Add override**. Only that date changes.

**A short day just once.** **Calendar exceptions** > **Half day** > set the **study minutes** for that day > **Add override**.

**Ramadan, or a different routine for a few weeks.** Add a **Ramadan schedule** exception for each date, with that day's study minutes. For a long stretch it is quicker to change **Study minutes a day** in the Term planner, rebuild, and change it back afterwards.

**An exam on a date instead of normal lessons.** **Assessments** > the paper > **Schedule** > tick **Make the date an exam day**. That day's timetable is replaced by the paper (4.5).

**Finish the school day early.** **Live** > **End the school day**.

## 9.3 Lessons

**A lesson keeps coming back.** It was skipped or never finished. A lesson only moves on when the learner presses **Finish** on Today (or works through it on the lesson page). Finish it and the next lesson follows.

**Go back over an old lesson.** **Subjects** > the subject > tap the lesson. Every lesson stays open, ticked or not.

**See what is coming next in a subject.** **Subjects** > the subject. The **Next** lesson is marked, and the lessons after it are listed in order.

**Skip a lesson for today.** **Today** > **Skip** on the card > choose a reason. It comes back next time that subject is on.

**Change the order within a period.** **Today** > the up and down arrows on the cards.

**A textbook page is hard to read.** Tap the page to open it full size, or switch to another book's tab. A parent can **Pin** the better passage so it comes first (**Library** > the book > **Pin**).

**Remove a textbook passage that does not fit the lesson.** **Library** > the book > **Hide** next to that lesson. **Show** brings it back.

**Check the lesson notes before the learner sees them.** **Lesson notes** > **Read it on the lesson page**. Then **Approve**, or **Approve all drafts** for a unit. Drafts are still shown, labelled **Draft**.

## 9.4 Questions, quizzes and marking

**Set homework or a weekly quiz.** **Assessments** > the subject > **Homework**, **Weekly quiz** or **Monthly** > **Set it**. What it covers, the title, the date and the bank questions are already filled in (4.5).

**Turn a batch of new questions into a quiz.** **Questions** > **Add questions in bulk** > ... > tick **Also turn them into a draft quiz** before **Import**. The quiz waits in **Assessments**, ready to schedule.

**Add one question by hand.** **Questions** > **New question**.

**Give more time in a paper.** The learner presses **Ask for more time** in the paper; approve it on **Live**. It adds 20 minutes.

**Change why a mistake was made.** **Marking desk** > **Mistake notebook**.

**Leave a comment on a whole paper.** **Marking desk** > **Overall feedback** before **Save marks**.

## 9.5 During the day

**Give a break straight away.** Answer the request on **Live** or on the phone notification: **5 min**, **10 min** or **15 min**. The period timer waits until the break ends.

**Send a quick note to the study screen.** **Live** > **Send to screen** > type it > send.

**See whether he is working right now.** **Live**: online or offline, the current period and task, the timer and whether the app is on screen.

**See exactly what the learner sees.** Parent menu > **Student view**.

**Let the learner ask for help without stopping.** **I am stuck** on the lesson card, or **Ask** > help. Neither breaks the streak.

**Stop notifications at night.** **Settings** > **Quiet hours**. The bell still collects everything.

**Work with no internet.** Today keeps working on the device. Start, Finish, Skip and study time are held and sent later; press **Send now** once the connection is back (3.1).

## 9.6 Terms and subjects

**Change a term's dates.** **Term planner** > **First day** and **How long** > **Save plan**.

**Mark the mid-term or end-of-term exam week.** **Term planner** > pick the week ("Week 6") > **Save plan**.

**Add the next term.** **Term planner** > **Add a term**. It starts two weeks after the last one and copies its minutes a day, study days and start time.

**Add or drop a subject.** **Term planner** > tick or untick it > **Save plan**. Leave **Use these subjects for every term** ticked to change every term at once. Then **Rebuild the week for me**.

**Change the target grade or exam series.** **Term planner** > the subject's **target grade** and exam series > **Save plan**.

## 9.7 Devices, accounts and help

**The learner was signed out on his own device.** **Settings** > **Student devices** > **Get sign-in code** (or tap the code already shown to copy it) > type it on that device's **Pair** page (2.4).

**A new or replacement device.** **Settings** > **Student devices** > **Revoke** the old one > pair the new one with a fresh code (2.3).

**Change the parent PIN.** **Settings** > **Guardian PIN** (2.2).

**Keep a copy of everything.** **Settings** > **Download household data**.

**Add a documentary to Trivia.** **Trivia** > **New module** > paste the YouTube link (4.12).

**Something is broken or wrong.** Menu > **Report a problem** (7.10). Say what happened and what you expected; the page you were on is attached for you.
