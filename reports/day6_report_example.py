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
    c.drawString(18*mm,11*mm,"11+ Tuition Portal  |  Progress report, day 6  |  ASC Development")
    c.drawRightString(A4[0]-18*mm,11*mm,"Page %d"%d.page); c.restoreState()

W=A4[0]-36*mm
doc=SimpleDocTemplate("/home/claude/out/11plus-portal-progress-day-6.pdf",pagesize=A4,leftMargin=18*mm,rightMargin=18*mm,topMargin=17*mm,bottomMargin=19*mm,
    title="11+ Tuition Portal: progress report, day 6",author="ASC Development")
s=[Spacer(1,20*mm),Paragraph("Progress report: day 6",H0),Paragraph("Your new 11+ Tuition Portal",H0B),Spacer(1,4),
   Paragraph("Prepared for Maithili, 11+ by Maithili. Prepared by Ayush Chavan, ASC Development. Saturday 5 December 2026.",SUB),Spacer(1,8),
   Paragraph("This report covers today's work on your portal: repeated assignments and the full delivery record. It also answers your message today about adding to the library. It goes with today's progress email and gives the detail behind it.",P)]

s.append(Paragraph("In short",H1))
for b in ["Day 6 of 14 is complete, and the build is on schedule.",
          "Repeated assignments are built. You upload a worksheet once, then give it again every day, every 2 days, every week or every 2 weeks, for as many times as you choose.",
          "You can also set work to start on a later date. Families only see it once that date arrives.",
          "For any worksheet you can now see everyone who has had it, how many times, and whether it was opened.",
          "The portal reminds you if a student already has a worksheet you are about to give them.",
          "Your message today: yes, you can add new files to the library at any time, as many as you like, and the same will apply to videos.",
          "Tomorrow, day 7, is videos in the library."]:
    s.append(Paragraph(b,BL,bulletText="\u2022"))

s.append(Paragraph("Your message today: adding to the library",H1))
s.append(Paragraph("You asked for the option to upload additional files and videos whenever required, because you regularly create new questions and learning materials. This is how the library works. There is no fixed number of items and no cut-off date: you can add one file or many at any time, put them in an existing folder or a new one, and they are ready to give to students straight away. The video library, which starts tomorrow, is being built the same way, so you can keep adding videos as you record them.",P))

s.append(Paragraph("What was built today",H1))
s.append(tbl(["Built today","What it means for you"],[
 ["Give it again","When you give work to students there is a new choice, \"Give it again\": just this once, every day, every 2 days, every week or every 2 weeks. You then choose how many times in all, from 2 to 30. The worksheet is still stored once and reused each time."],
 ["See the dates before you confirm","As soon as you choose a repeat, the screen lists the exact dates the work will arrive on, so there are no surprises."],
 ["Give it from a later date","Work can start today or on any later date. Until that date arrives, families cannot see it."],
 ["What families see","Each repeat arrives on its own date, marked New, and labelled, for example, \"2 of 7\". Families never see the ones that are still to come."],
 ["One entry for a repeat","In \"Given to students\" a repeat appears as a single entry, for example \"Repeats every day, 3 times, 5 Dec to 7 Dec\". It shows which ones have arrived, who opened each, and which dates are still to come."],
 ["Stop a repeat","One button cancels the ones still to come. Anything families already have stays with them. It asks you to confirm first."],
 ["Time to finish","If you set a date to finish by, each repeat gets the same number of days as the first one."],
 ["Record for each worksheet","In the library, any worksheet that has been given out shows \"Given to 2 students: see who\". Pressing it lists every student who has had that worksheet, the dates, how many times, and whether it was opened."],
 ["Reminder before giving twice","If you tick a student who already has one of the worksheets you are giving, a note tells you, with the date. It is only a reminder, so you can still go ahead."],
 ["On the student's page","A student's page now also shows repeats that are still to come, marked as not yet visible to the family."],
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
 ["Add new files to the library at any time","Done","Day 5"],
 ["Repeated assignments from one upload, full delivery record","Done","Day 6"],
 ["Video library: upload once, add videos at any time, assign to students or groups, a record under each student","Next","Day 7, Sun 6 Dec"],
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
 ["Chose a repeat and asked for it only once","Refused: a repeat needs at least 2 times."],
 ["Gave one worksheet every day, 3 times","Three entries were created, on today and the next two days."],
 ["Signed in as that student's parent","Only today's worksheet was there, labelled \"1 of 3\". The other two were not visible."],
 ["Tried to reach a worksheet whose date had not arrived, as the parent","Not possible: the entry, the worksheet and the file were all hidden."],
 ["Moved that date to today","It appeared for the family straight away, with nothing else needing to happen."],
 ["A parent tried to bring a date forward","Not possible."],
 ["Looked at \"Given to students\" as the tutor","The repeat showed as one entry with 2 still to come and their dates."],
 ["Stopped the repeat","The two still to come were cancelled. The one the family already had stayed."],
 ["Opened the record for a worksheet","It listed exactly the students who had been given it."],
 ["Ticked a student who already had the worksheet","A reminder appeared for that student, and not for a student who had never had it."],
 ["Every new screen on a computer and on a phone","No errors, and nothing runs off the side of the screen."],
],[70*mm,W-70*mm]))
s.append(Spacer(1,4)); s.append(Paragraph("All tests used made-up families and sample worksheets, and the tests from days 1 to 5 were run again to make sure nothing was broken.",SM))

s.append(PageBreak())
s.append(Paragraph("What it looks like",H1))
s.append(Paragraph("On a computer: setting up a repeat, the repeat in your list with what is still to come, the record for one worksheet, and the library.",P))
s.append(Spacer(1,6))
s.append(Image("/home/claude/out/day6-computer-screens.jpg",width=W,height=W*1306/1596))
s.append(Spacer(1,8))
s.append(KeepTogether([Paragraph("On a phone: a parent's home screen showing the first of three, and your list of what you have given out.",P),
  Spacer(1,6), Image("/home/claude/out/day6-phone-screens.jpg",width=W*0.5,height=W*0.5*1050/736)]))
s.append(Spacer(1,4)); s.append(Paragraph("All names, details and worksheets shown are made up for testing.",SM))

blk=[Paragraph("What comes next",H1),
     Paragraph("Tomorrow, Sunday 6 December: videos in the library. You will upload each video once, keep adding new ones whenever you like, give them to any student or group, and see under each student which videos they have been given.",P)]
s.append(KeepTogether(blk))
doc.build(s,onFirstPage=deco,onLaterPages=deco)
