s=open('/home/claude/tools/make_day8_9.py').read()
exec(s[:s.index('W=A4[0]-36*mm')].replace('days 8 and 9','day 10'))
from reportlab.platypus import CondPageBreak
W=A4[0]-36*mm
doc=SimpleDocTemplate("/home/claude/out/11plus-portal-progress-day-10.pdf",pagesize=A4,leftMargin=18*mm,rightMargin=18*mm,topMargin=17*mm,bottomMargin=19*mm,
    title="11+ Tuition Portal: progress report, day 10",author="ASC Development")
s=[Spacer(1,20*mm),Paragraph("Progress report: day 10",H0),Paragraph("Your new 11+ Tuition Portal",H0B),Spacer(1,4),
   Paragraph("Prepared for Maithili, 11+ by Maithili. Prepared by Ayush Chavan, ASC Development. Wednesday 9 December 2026.",SUB),Spacer(1,8),
   Paragraph("This report covers today's work: students sitting a mock test, you marking it, and the family seeing the result. It was built the way you asked for this week: on paper first.",P)]

s.append(Paragraph("In short",H1))
for b in ["Day 10 of 14 is complete. The build is on its original dates and finishes on Sunday 13 December.",
          "Paper is now the normal way to sit a mock test. The family prints the test and an answer sheet, the child writes the answers by hand, and the parent uploads a photo of the answer sheet. Parents never type answers in.",
          "The photo comes to you. You mark it on one screen with the answer sheet beside your correct answers, and the family sees nothing until you release the result.",
          "Sitting on screen is an option you can switch on for any single test. When it is on, the family is still offered paper first, so yes: students can always choose paper.",
          "The questions stay hidden until a test is started, and the answers stay hidden until you release the result.",
          "Tomorrow, day 11, is assignments completed and handed in through the portal, built the same paper-first way."]:
    s.append(Paragraph(b,BL,bulletText="•"))

s.append(Paragraph("Sitting a test on paper",H1))
s.append(tbl(["Built","What it means for you"],[
 ["Mock tests on the family's home screen","Each child's tests are listed with where they have got to: To do, Started, Handed in or Marked, and the score once you release it."],
 ["Start on paper","The family sees the test's name, the time allowed, your instructions and your note. The questions only appear when they press Start on paper, so nobody can read ahead."],
 ["A printable test paper","Your questions laid out for printing, with the marks for each, the time allowed and your instructions. No answers are on it."],
 ["A printable answer sheet","One clearly numbered box for every question, with the child's name already on it. Small boxes for a letter or a short answer, a large box for a written answer. The child writes by hand, one answer in each box."],
 ["The parent uploads a photo","The only job for the parent: take a photo of each page of the answer sheet on their phone and add it. A scan or a PDF works too. They can add several pages and remove one that came out badly."],
 ["Hand in","Once handed in, nothing can be added, removed or changed. The family sees that it has been handed in and that the result will appear there."],
],[40*mm,W-40*mm]))

s.append(CondPageBreak(60*mm))
s.append(Paragraph("Marking and results",H1))
s.append(tbl(["Built","What it means for you"],[
 ["You can see what needs marking","Mock tests shows how many tests have been handed in and are waiting. Each test lists every student it was given to and where they are: not started, started, handed in, or their score."],
 ["One marking screen","The photo of the answer sheet is on one side and stays in view. On the other side is each question with your correct answer and your marking notes. Press the mark for each question: one press for right or wrong, or any mark in between."],
 ["Notes and an overall comment","Add a note to any question and an overall comment for the family. Both are optional."],
 ["Nothing is seen until you release it","Save your marking and come back to it later; the family still sees nothing. Release the result needs every question marked. If you release by mistake you can take the result back."],
 ["What the family sees","The score and your comment, then every question with a tick or a cross, the correct answer, your marking notes and your note. They can open the test paper and their photo again."],
 ["Sit it again","If something went wrong, one button clears a student's sitting so they can start afresh."],
],[40*mm,W-40*mm]))

s.append(Paragraph("Sitting on screen, when you allow it",H1))
s.append(tbl(["Built","What it means for you"],[
 ["Off unless you switch it on","Every test is paper only to begin with. Each test has a tick box, \"Also allow sitting on screen\". You decide test by test."],
 ["Paper is still offered","With the box ticked, the family sees Start on paper first and Start on screen instead underneath. They choose."],
 ["A clock that cannot be paused","The time starts when they press start and is kept by the portal, not the child's device. Closing the page or refreshing does not stop it or lose any answers. When time is up the test hands itself in, and late answers are refused."],
 ["Marked for you where possible","Multiple choice and short answers are marked the moment the test is handed in. Written answers wait for you. You can change any automatic mark, and you still choose when to release the result."],
],[40*mm,W-40*mm]))

s.append(Paragraph("Automatic reading of answer sheets",H1))
s.append(Paragraph("You asked whether the portal could check uploaded answer sheets itself. As agreed, that is the second part and follows after launch. Today's work was built ready for it: every answer sheet has the same layout, with one numbered box for each answer, which is what makes reading a photo reliable. When it is added, short answers will be read and marked for you, parents and students will be able to correct anything that was misread, each correction will be kept beside the original photo so you can see it, and longer written answers will still come to you.",P))

s.append(Paragraph("Your requirements: where each one stands",H1))
rows=[
 ["Remove Overview, Progress, Updates and the red issue box","Done","Day 1"],
 ["Fast switching between screens","Done, and checked again today","Day 1"],
 ["Ex-students kept separate, access off","Done","Days 1 and 2"],
 ["Student profiles, parents and logins","Done","Day 2"],
 ["Schedule with no recurring appointments, in clock order","Done","Days 3 and 4"],
 ["Crossed-out lessons not charged, \"?\" for not confirmed","Done on the schedule; used by invoices on day 12","Day 3"],
 ["Message board where you pick and choose the students","Done","Day 4"],
 ["Lesson notices to parents by email, with a record","Done; automatic sending to be switched on","Day 4"],
 ["Library: upload each worksheet once, folders, search, reuse","Done","Day 5"],
 ["Assign to individual students or groups; download and print","Done","Day 5"],
 ["Repeated assignments from one upload, full delivery record","Done","Day 6"],
 ["Video library: upload once, add any time, assign, record under each student","Done","Day 7"],
 ["Videos: portal only, no download or forwarding, leavers lose access, silence trimmed","Done","Day 8"],
 ["Mock tests: your own questions, answers, marking notes and time limit; give to students or groups","Done","Day 9"],
 ["Mock tests: sat on paper with an uploaded answer sheet, marked by you, results and review","Done","Day 10"],
 ["Mock tests: on-screen timed sitting as an option you switch on, paper always available","Done","Day 10"],
 ["Answer sheets read and checked automatically, with corrections by parents and students","Second part, after launch","To be agreed"],
 ["Assignments completed and handed in through the portal","Next","Day 11, Thu 10 Dec"],
 ["Monthly invoices from the schedule, at 35 pounds a lesson, with price changes by date","Planned","Day 12, Fri 11 Dec"],
 ["Data protection pack","Privacy rules in place; pack to follow","Day 13, Sat 12 Dec"],
 ["Documentation, source code and handover","Being written as the build goes","Day 14, Sun 13 Dec"],
]
s.append(tbl(["Requirement","Status","When"],rows,[W-85*mm,50*mm,35*mm]))

s.append(Paragraph("How today's work was tested",H1))
s.append(tbl(["Test","Result"],[
 ["Opened a test as a parent before starting it","The name, time and instructions were shown. No questions."],
 ["Looked for Start on screen on a test where you had not allowed it","Not offered. Trying to start on screen anyway was refused."],
 ["Started on paper and opened both printable pages","The test paper showed all six questions and no answers. The answer sheet had six numbered boxes and the child's name."],
 ["Uploaded a file that was not a photo or PDF","Refused, with a plain explanation."],
 ["Uploaded a photo of a completed answer sheet and handed in","Accepted. After handing in, nothing could be added or removed."],
 ["Tried to hand in with no photo","Not possible."],
 ["Another family tried to see the photo, add to it, or hand the test in","Refused every time."],
 ["Looked for the answers as the family after handing in, before marking","No answers and no marks visible."],
 ["Marked the test from the photo and saved without releasing","The family still saw only \"Handed in\"."],
 ["Tried to release with a question unmarked","Not allowed until every question had a mark."],
 ["Released the result","The family saw 8 out of 11, the comment, the correct answers and the note on the question that was wrong."],
 ["A parent tried to give their child marks, extra time or a finished result","Not possible."],
 ["Ticked \"Also allow sitting on screen\" on the test","The second child was offered paper first and on screen second."],
 ["Sat the test on screen, answered four questions, closed and reopened the page","All four answers were still there and the clock had kept running."],
 ["Sent an answer after the time had run out","Refused, and the earlier answer was kept."],
 ["Handed in the on-screen test","Multiple choice and short answers were marked automatically and correctly. The written answer waited for marking. The family saw no marks until release."],
 ["Used \"Let this student sit it again\"","The sitting was cleared and the family could start afresh."],
 ["Every new screen on a computer and on a phone","No errors, and nothing runs off the side of the screen."],
],[70*mm,W-70*mm]))
s.append(Spacer(1,4)); s.append(Paragraph("All tests used made-up families and sample questions, and the tests from days 1 to 9 were run again to make sure nothing was broken.",SM))

s.append(PageBreak())
s.append(Paragraph("What it looks like",H1))
s.append(Paragraph("A parent's phone: before starting, the four steps with a photo added, handed in, and the result after you release it.",P))
s.append(Spacer(1,6))
s.append(Image("/home/claude/out/day10-paper-phone.jpg",width=W,height=W*1174/1660))
s.append(PageBreak())
s.append(Paragraph("The two pages the family prints: the test paper and the answer sheet.",P))
s.append(Spacer(1,6))
s.append(Image("/home/claude/out/day10-print.jpg",width=W,height=W*1044/1836))
s.append(Spacer(1,10))
s.append(Paragraph("Your marking screen: the uploaded answer sheet beside each question, your correct answers and your marking notes.",P))
s.append(Spacer(1,6))
s.append(Image("/home/claude/out/day10-marking.jpg",width=W*0.72,height=W*0.72*1504/1444))
s.append(PageBreak())
s.append(KeepTogether([Paragraph("When you allow on screen: the family's choice with paper first, and the timed test.",P),
  Spacer(1,6), Image("/home/claude/out/day10-screen-phone.jpg",width=W*0.6,height=W*0.6*1075/816)]))
s.append(Spacer(1,4)); s.append(Paragraph("All names, details and questions shown are made up for testing. The handwriting on the sample answer sheet was added by the test.",SM))

blk=[Paragraph("What comes next",H1),
     Paragraph("Tomorrow, Thursday 10 December: assignments completed and handed in through the portal. It follows the same approach as today: the work is done on paper, the parent uploads a photo, and it comes to you with a record of who has handed in and who has not.",P)]
s.append(KeepTogether(blk))
doc.build(s,onFirstPage=deco,onLaterPages=deco)
