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
    c.drawString(18*mm,11*mm,"11+ Tuition Portal  |  Progress report, day 4  |  ASC Development")
    c.drawRightString(A4[0]-18*mm,11*mm,"Page %d"%d.page); c.restoreState()

W=A4[0]-36*mm
doc=SimpleDocTemplate("/home/claude/out/11plus-portal-progress-day-4.pdf",pagesize=A4,leftMargin=18*mm,rightMargin=18*mm,topMargin=17*mm,bottomMargin=19*mm,
    title="11+ Tuition Portal: progress report, day 4",author="ASC Development")
s=[Spacer(1,20*mm),Paragraph("Progress report: day 4",H0),Paragraph("Your new 11+ Tuition Portal",H0B),Spacer(1,4),
   Paragraph("Prepared for Maithili, 11+ by Maithili. Prepared by Ayush Chavan, ASC Development. Thursday 3 December 2026.",SUB),Spacer(1,8),
   Paragraph("This report covers today's work on your portal: messages to the students you choose, lesson notices, and the change you asked for on the schedule. It goes with today's progress email and gives the detail behind it.",P)]

s.append(Paragraph("In short",H1))
for b in ["Day 4 of 14 is complete, and the build is on schedule.",
          "The message board is built, with the one thing your current portal does not let you do: you pick and choose exactly which students receive each message.",
          "No family can see who else received a message, and you can see who has opened it and when.",
          "Lesson notices are built for email, as you chose. The portal writes the note for each parent, and keeps a record of what was sent.",
          "The schedule now reads like a normal calendar, as you asked this morning: 9am at the top, running down in order to the last lesson of the evening.",
          "Tomorrow, day 5, is the library for worksheets: upload once, then assign to any student or group."]:
    s.append(Paragraph(b,BL,bulletText="\u2022"))

s.append(Paragraph("What was built today",H1))
s.append(tbl(["Built today","What it means for you"],[
 ["Messages in the menu","A new Messages item sits in your menu, with a list of everything you have sent, newest first."],
 ["Write once, choose who receives it","Type a title and the message, then tick the students it is for. One button ticks everyone, and one button ticks a whole group, such as Maths or English. After that you can tick or untick anyone by hand, so any mix is possible. The send button tells you how many students it will go to before you press it."],
 ["Private to each family","Each family sees only the messages sent to their own child. Nobody can see who else received a message, in the same way as a BCC email."],
 ["Where families see it","Messages appear on the family's home screen as soon as you send them, newest first. A message that has not been opened is marked New. A parent with two children sees which child each message is for."],
 ["Who has opened it","For every message you can see exactly who it went to, who has opened it, and when. The list shows this at a glance, for example \"Opened by 1 of 3\"."],
 ["Take a message back","If you send something by mistake, one button removes it from every family's screen. It asks you to confirm first."],
 ["On the student's page","Each student's page now shows how many messages they have been sent and when the latest one was."],
 ["Lesson notices, by email","Choose the dates and press one button. The portal writes a short note for each parent, for each lesson: a reminder for a lesson that is going ahead, a request to confirm for a lesson with a \"?\", and a note that a crossed-out lesson is not happening and will not be charged. Pressing the button twice never creates duplicates."],
 ["Sending a notice","Each notice has an \"Open in email\" button. It opens your own email with the parent's address, the subject and the wording already filled in, so sending is one press. There is also a WhatsApp button and a copy button if you ever want them."],
 ["A record of every notice","Every notice stays in a list showing whether it is waiting or sent, and when, so you can always see who was told what."],
 ["Fully automatic sending","The portal is ready to send notices by email on its own. That is switched on once the email sending service is connected to your domain. Until then nothing goes out without you pressing a button."],
 ["Schedule in clock order","Following your message this morning, the schedule now starts at 09:00 at the top and runs down in order to 20:00 to 21:00, the same for every day of the week. Your usual hours are still lightly tinted. Bringing in a schedule from your Excel sheet works exactly as before."],
],[40*mm,W-40*mm]))

s.append(Paragraph("Your requirements: where each one stands",H1))
rows=[
 ["Remove Overview, Progress, Updates and the red issue box","Done","Day 1"],
 ["Fast switching between screens","Done, and checked again today","Day 1"],
 ["Ex-students kept separate, access off","Done","Days 1 and 2"],
 ["Student profiles, parents and logins","Done","Day 2"],
 ["Schedule with no recurring appointments, now in clock order","Done","Days 3 and 4"],
 ["Crossed-out lessons not charged, \"?\" for not confirmed","Done on the schedule; used by invoices on day 12","Day 3"],
 ["Message board where you pick and choose the students","Done","Day 4"],
 ["Lesson notices to parents by email, with a record","Done; automatic sending to be switched on","Day 4"],
 ["Library for worksheets: upload once, assign to students or groups; download and print","Next","Day 5, Fri 4 Dec"],
 ["Repeated assignments from one upload","Planned","Day 6, Sat 5 Dec"],
 ["Video library: upload once, assign to students or groups, a record under each student","Planned","Day 7, Sun 6 Dec"],
 ["Videos: portal only, no download or forwarding, leavers lose access, silence trimmed","Planned","Day 8, Mon 7 Dec"],
 ["Mock tests and timed assessments","Planned","Days 9 and 10"],
 ["Online assignments completed in the portal","Planned","Day 11, Thu 10 Dec"],
 ["Monthly invoices from the schedule, at 35 pounds a lesson, with price changes by date","Planned","Day 12, Fri 11 Dec"],
 ["Data protection pack","Privacy rules in place; pack to follow","Day 13"],
 ["Documentation, source code and handover","Being written as the build goes","Day 14, Sun 13 Dec"],
]
s.append(tbl(["Requirement","Status","When"],rows,[W-85*mm,50*mm,35*mm]))

s.append(Paragraph("How today's work was tested",H1))
s.append(tbl(["Test","Result"],[
 ["Pressed send with nobody ticked","Refused, with a clear message. Everything typed stayed in place."],
 ["Ticked everyone, unticked everyone, then ticked one student and sent","Sent to that one student only."],
 ["Signed in as that student's parent, on a phone-sized screen","The message was there, marked New. Opening it showed the full text."],
 ["Signed in as a different family","The message was not there, and there was no sign it existed."],
 ["Looked at the message again as the tutor","It showed the parent's name and the time they opened it."],
 ["Took the message back","It disappeared from the family's screen."],
 ["A parent tried to send a message, change one, or add their child to one","Not possible."],
 ["Signed in as the parent of a student who has left","Saw no messages."],
 ["Prepared notices for two dates, then pressed the button again","Two notices the first time, none the second, so no duplicates."],
 ["Checked the email and WhatsApp buttons","Each opened with the right parent and the right wording."],
 ["Marked a notice as sent","The record showed it as sent, with the time."],
 ["The schedule after the change","Lessons sit in the same slots as before, now in clock order. All of yesterday's schedule tests were run again and passed."],
 ["Every new screen on a computer and on a phone","No errors, and nothing runs off the side of the screen."],
],[70*mm,W-70*mm]))
s.append(Spacer(1,4)); s.append(Paragraph("All tests used made-up families, and the tests from days 1 to 3 were run again to make sure nothing was broken. On speed: the Messages screen appears in under a fifth of a second on the test machine.",SM))

s.append(PageBreak())
s.append(Paragraph("What it looks like",H1))
s.append(Paragraph("On a computer: writing a message and choosing who it is for, seeing who opened it, the list of sent messages, and lesson notices.",P))
s.append(Spacer(1,6))
s.append(Image("/home/claude/out/day4-computer-screens.jpg",width=W,height=W*1171/1596))
s.append(Spacer(1,8))
s.append(KeepTogether([Paragraph("The schedule in clock order, 09:00 at the top.",P),Spacer(1,6),Image("/home/claude/out/day4-schedule.jpg",width=W*0.8,height=W*0.8*815/1150)]))
s.append(PageBreak())
s.append(KeepTogether([Paragraph("On a phone: a parent reading a message, a parent of two children with new messages, and your own screens for writing and reviewing messages.",P),
  Spacer(1,6), Image("/home/claude/out/day4-phone-screens.jpg",width=W,height=W*950/1448)]))
s.append(Spacer(1,4)); s.append(Paragraph("All names and details shown are made up for testing.",SM))

blk=[Paragraph("What comes next",H1),
     Paragraph("Tomorrow, Friday 4 December: the library for worksheets and homework. You will upload each worksheet once, keep it in folders, and assign it to any student or group as often as you like, with parents able to download and print it.",P)]
s.append(KeepTogether(blk))
doc.build(s,onFirstPage=deco,onLaterPages=deco)
