# Moving real data from the old portal

## What there is to move

Confirmed by the client on 30 Nov 2026: there are no files, worksheets or videos on her
current portal. They are on her own computer, and she uploads them to the new library
herself. So the move is only the list of students and parents, about 25 rows:

| In her list | Goes to |
|---|---|
| Student first name and surname | The student's name |
| Parents' names (sometimes two in one cell) | One parent record each |
| Parent 1 and parent 2 email | Each parent's sign-in email |
| Parent 1 and parent 2 WhatsApp number | Each parent's mobile, in international format (+44 ...) |

Her list has no school year, so the year is added afterwards on each student's page.
Nothing is taken from the old portal itself. Nobody logs in to it, and the password in her
original document is never used.

## Who does it

Ayush, with the client, after she has approved the portal. Real details are entered only
into the live portal: never into the repo, a test, a chat or a document.

## Steps

1. **Finish the go-live checklist** in [deployment.md](deployment.md) first, including
   removing the sample families and creating her tutor login.
2. **Check the list with her.** Current students only. Confirm spellings, which parent goes
   with which child, and that each email address is one the parent actually reads, because
   it becomes their sign-in.
3. **Add the families.** With about 25 students, the quickest safe way is the portal's own
   "Add a student" screen: roughly a minute each, and it creates the parent logins, links
   brothers and sisters to the same parent automatically, and shows each family's sign-in
   details once with "Copy to send". No import script touches real data.
4. **Send each family their sign-in details** from her own email or WhatsApp, using the
   copied text. Ask them to sign in and check they see only their own child.
5. **Enter next month's lessons** in the schedule, or bring in her spreadsheet with the
   import (it lists any name it cannot match).
6. **Upload a first batch** of worksheets and videos to the library.
7. **Run in parallel for a week** if she wishes: the old portal stays as it is until she is
   happy, then she tells families the new address is the only one.
8. **Close the old portal.** Her arrangement with its developer is hers to end. Ask that
   developer to confirm in writing that the families' data held there has been deleted.

## If something goes wrong

Each family is added on its own, so a mistake affects one family and is corrected on that
student's page (edit details, remove a parent, make a new password). Nothing in this plan
overwrites or deletes anything.
