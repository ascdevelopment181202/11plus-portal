from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, Image, KeepTogether

INK=colors.HexColor("#111111"); MUTE=colors.HexColor("#5f5f5f"); SOFT=colors.HexColor("#f4f4f4"); LINE=colors.HexColor("#d9d9d9")
def S(n,**k):
    b=dict(fontName="Helvetica",fontSize=9.8,leading=14,textColor=INK); b.update(k); return ParagraphStyle(n,**b)
H0=S("h0",fontName="Helvetica-Bold",fontSize=22,leading=26); H0B=S("h0b",fontName="Helvetica-Bold",fontSize=13,leading=18)
SUB=S("sub",fontSize=10.5,leading=15,textColor=MUTE); H1=S("h1",fontName="Helvetica-Bold",fontSize=13.5,leading=18,spaceBefore=12,spaceAfter=6)
P=S("p"); SM=S("sm",fontSize=8.6,leading=12,textColor=MUTE); TH=S("th",fontName="Helvetica-Bold",fontSize=8.6,leading=11,textColor=colors.white)
C=S("c",fontSize=8.9,leading=12.4); CB=S("cb",fontName="Helvetica-Bold",fontSize=8.9,leading=12.4)
BL=S("bl",leftIndent=12,bulletIndent=2,spaceAfter=3)
def tbl(head,rows,widths):
    data=[[Paragraph(h,TH) for h in head]]+[[Paragraph(x,CB if i==0 else C) for i,x in enumerate(r)] for r in rows]
    t=Table(data,colWidths=widths,repeatRows=1)
    t.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),colors.black),("VALIGN",(0,0),(-1,-1),"TOP"),
        ("ROWBACKGROUNDS",(0,1),(-1,-1),[colors.white,SOFT]),("LINEBELOW",(0,0),(-1,-1),0.4,LINE),
        ("LEFTPADDING",(0,0),(-1,-1),6),("RIGHTPADDING",(0,0),(-1,-1),6),("TOPPADDING",(0,0),(-1,-1),5),("BOTTOMPADDING",(0,0),(-1,-1),5)]))
    return t
def deco(c,d):
    c.saveState()
    if d.page==1:
        c.setFillColor(colors.black); c.rect(0,A4[1]-30*mm,A4[0],30*mm,stroke=0,fill=1)
        c.setFillColor(colors.white); c.setFont("Helvetica-Bold",15); c.drawString(18*mm,A4[1]-17*mm,"ASC DEVELOPMENT")
        c.setFont("Helvetica",9); c.drawString(18*mm,A4[1]-23*mm,"Software for service businesses")
        c.drawRightString(A4[0]-18*mm,A4[1]-17*mm,"ascdev.tech"); c.drawRightString(A4[0]-18*mm,A4[1]-23*mm,"07784 071383")
    else:
        c.setStrokeColor(colors.black); c.setLineWidth(1.2); c.line(18*mm,A4[1]-12*mm,A4[0]-18*mm,A4[1]-12*mm)
    c.setFont("Helvetica",8); c.setFillColor(MUTE)
    c.drawString(18*mm,11*mm,"11+ Tuition Portal  |  Progress report, days 8 and 9  |  ASC Development")
    c.drawRightString(A4[0]-18*mm,11*mm,"Page %d"%d.page); c.restoreState()

W=A4[0]-36*mm
doc=SimpleDocTemplate("/home/claude/out/11plus-portal-progress-days-8-9.pdf",pagesize=A4,leftMargin=18*mm,rightMargin=18*mm,topMargin=17*mm,bottomMargin=19*mm,
    title="11+ Tuition Portal: progress report, days 8 and 9",author="ASC Development")
s=[Spacer(1,20*mm),Paragraph("Progress report: days 8 and 9",H0),Paragraph("Your new 11+ Tuition Portal",H0B),Spacer(1,4),
   Paragraph("Prepared for Maithili, 11+ by Maithili. Prepared by Ayush Chavan, ASC Development. Tuesday 8 December 2026.",SUB),Spacer(1,8),
   Paragraph("This report covers two days of work completed today: the extra protection for videos, and writing mock tests. It goes with today's progress email and gives the detail behind it.",P)]

s.append(Paragraph("In short",H1))
for b in ["Days 8 and 9 of 14 were both completed today, which makes up the day lost at the weekend. The build is back on its original dates and finishes on Sunday 13 December.",
          "Videos now have their own player with no download or save option, and the viewer's name is shown over the picture while it plays.",
          "A video cannot be passed on as a link. It only plays for someone signed in to the portal who was given it.",
          "Silence at the end of a video is detected automatically, and the video stops when the sound ends.",
          "You can now write your own mock tests: your questions, the answers, the marking notes and a time limit, and give them to any student or group.",
          "Tomorrow, day 10, is the student's side: sitting a test against the clock, marking, and review."]:
    s.append(Paragraph(b,BL,bulletText="\u2022"))

s.append(Paragraph("Day 8: protecting your videos",H1))
s.append(tbl(["Built","What it means for you"],[
 ["No download or save option","Videos play in the portal's own player, with its own play, pause, sound and full screen buttons. The usual browser menu that offers to save a video is not available, and right-click is switched off on the player."],
 ["Cannot be passed on as a link","A video is never given out as a link. The portal checks who is signed in every time a piece of the video is requested. If a parent copies the address and sends it to someone else, it does not play for them."],
 ["The viewer's name on screen","While a video plays, the name of the person signed in and the date are shown over the picture, and move around every few seconds. If someone records their screen and shares it, the recording shows whose login it came from. The name stays on in full screen."],
 ["Silence at the end is trimmed","When you add a video, the portal checks where the sound ends. If the last part is silent, the video stops when the sound ends and the shorter length is the one shown to you and to families. You are told when this happens, and you can switch it off for any single video."],
 ["Students who leave","Tested again today: the moment a student is moved to ex-students, their family can no longer play any video or open any worksheet. If the student returns, access comes back."],
],[40*mm,W-40*mm]))
s.append(Spacer(1,5))
s.append(Paragraph("One honest note: no website can stop someone pointing a second phone at the screen and filming it. The name shown over the video is there to discourage that, because it identifies the family the recording came from.",SM))

s.append(Paragraph("Day 9: writing mock tests",H1))
s.append(tbl(["Built","What it means for you"],[
 ["Mock tests in the menu","Mock tests lists every test you have written, marked Draft or Ready, with the number of questions, the marks, the time allowed and how many students have it."],
 ["Your own questions","Add as many questions as you like, of three kinds. Multiple choice: 2 to 6 choices, and you tick the correct one. Short answer: you list the answers you accept, and capital letters and extra spaces are ignored. Written answer: a longer answer that you mark yourself."],
 ["Marks, answers and marking notes","Each question has its own marks, and space for an explanation or marking notes. The total marks and number of questions are always shown."],
 ["Time limit and instructions","Set the time allowed in minutes and write any instructions for the student."],
 ["Reorder, copy, remove","Move a question up or down, copy it, or remove it. You can also make a copy of a whole test to use as the start of a new one."],
 ["Draft and Ready","Save a half-finished test as a draft and come back to it. When you want to give it out, the portal checks it is complete and tells you exactly what is missing, for example \"Question 3: tick which choice is correct\"."],
 ["Preview","See the test exactly as a student will see it, and a second view with the correct answers and marking notes shown."],
 ["Give to students","Tick who sits it: everyone, a whole group, or any mix. Set the date it opens, an optional date to sit it by, and a note for the family. A test is sat once, so if a student already has it the portal tells you and leaves them as they are."],
 ["Answers kept back","A family can see that their child has been given a test, and nothing inside it. The questions will open only when the timed sitting starts, and the answers only after it has been handed in."],
],[40*mm,W-40*mm]))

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
 ["Mock tests: timed sitting, marking, results and review","Next","Day 10, Wed 9 Dec"],
 ["Online assignments completed in the portal","Planned","Day 11, Thu 10 Dec"],
 ["Monthly invoices from the schedule, at 35 pounds a lesson, with price changes by date","Planned","Day 12, Fri 11 Dec"],
 ["Data protection pack","Privacy rules in place; pack to follow","Day 13, Sat 12 Dec"],
 ["Documentation, source code and handover","Being written as the build goes","Day 14, Sun 13 Dec"],
]
s.append(tbl(["Requirement","Status","When"],rows,[W-85*mm,50*mm,35*mm]))

s.append(Paragraph("How today's work was tested",H1))
s.append(tbl(["Test","Result"],[
 ["Added a video with 8 seconds of sound followed by 4 seconds of silence","The silence was detected. The video showed as 8 seconds long and stopped when the sound ended."],
 ["Watched a video as a parent","It played in the portal's own player. The parent's name and the date were on the picture. No download or save option was present, and right-click did nothing."],
 ["Requested a piece of the video directly","It came from the portal itself, with no link to anywhere else that could be copied."],
 ["Tried the video's address as another family, and without signing in","Refused both times."],
 ["Moved a student to ex-students","Their family lost every video, worksheet and message at once. Moving the student back restored them."],
 ["Wrote a test with all three kinds of question","Saved correctly, with the right answers, accepted answers, marks and marking notes."],
 ["Tried to mark a test ready with a correct answer not ticked","Not allowed, and the screen said which question needed attention."],
 ["Changed a ready test so that it was incomplete","Refused, with the reason."],
 ["Moved questions up and down","The order changed and was saved."],
 ["Previewed the test both ways","The student view showed no answers. The second view showed them."],
 ["Gave the test to one student, then to two","The second time, the student who already had it was left alone and the screen said so."],
 ["Looked for the questions and answers as the family it was given to","They could see the test's name and time allowed, and no questions or answers."],
 ["A parent tried to write a test, change one, or give their child one","Not possible."],
 ["Copied a test, then deleted the original","The copy remained as a separate draft with all its questions."],
 ["Every new screen on a computer and on a phone","No errors, and nothing runs off the side of the screen."],
],[70*mm,W-70*mm]))
s.append(Spacer(1,4)); s.append(Paragraph("All tests used made-up families, sample clips and sample questions, and the tests from days 1 to 7 were run again to make sure nothing was broken.",SM))

s.append(PageBreak())
s.append(Paragraph("What it looks like",H1))
s.append(Paragraph("Videos: the player, and adding a video whose silent ending has been detected.",P))
s.append(Spacer(1,6))
s.append(Image("/home/claude/out/day8-screens.jpg",width=W,height=W*690/1596))
s.append(Spacer(1,8))
s.append(Paragraph("Mock tests: writing a test, the preview with answers, your list of tests, and choosing who sits one.",P))
s.append(Spacer(1,6))
s.append(Image("/home/claude/out/day9-computer-screens.jpg",width=W*0.86,height=W*0.86*1451/1596))
s.append(PageBreak())
s.append(KeepTogether([Paragraph("On a phone: a parent watching a video with their name on the picture, and writing and previewing a test.",P),
  Spacer(1,6), Image("/home/claude/out/day89-phone-screens.jpg",width=W*0.9,height=W*0.9*1050/1092)]))
s.append(Spacer(1,4)); s.append(Paragraph("All names, details, videos and questions shown are made up for testing.",SM))

blk=[Paragraph("What comes next",H1),
     Paragraph("Tomorrow, Wednesday 9 December: the student's side of mock tests. Sitting a test against the clock, automatic marking of multiple choice and short answers, your marking of written answers, and a review of the results for you and the family.",P)]
s.append(KeepTogether(blk))
doc.build(s,onFirstPage=deco,onLaterPages=deco)
