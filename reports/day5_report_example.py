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
    c.drawString(18*mm,11*mm,"11+ Tuition Portal  |  Progress report, day 5  |  ASC Development")
    c.drawRightString(A4[0]-18*mm,11*mm,"Page %d"%d.page); c.restoreState()

W=A4[0]-36*mm
doc=SimpleDocTemplate("/home/claude/out/11plus-portal-progress-day-5.pdf",pagesize=A4,leftMargin=18*mm,rightMargin=18*mm,topMargin=17*mm,bottomMargin=19*mm,
    title="11+ Tuition Portal: progress report, day 5",author="ASC Development")
s=[Spacer(1,20*mm),Paragraph("Progress report: day 5",H0),Paragraph("Your new 11+ Tuition Portal",H0B),Spacer(1,4),
   Paragraph("Prepared for Maithili, 11+ by Maithili. Prepared by Ayush Chavan, ASC Development. Friday 4 December 2026.",SUB),Spacer(1,8),
   Paragraph("This report covers today's work on your portal: the library for worksheets and homework, and giving work to students. It goes with today's progress email and gives the detail behind it.",P)]

s.append(Paragraph("In short",H1))
for b in ["Day 5 of 14 is complete, and the build is on schedule.",
          "The library you asked for is built. Each worksheet is uploaded once and kept in folders, and you can give it to any student or group as often as you like without uploading it again.",
          "You can add many files in one go, and find any of them again by name, folder, topic or year group.",
          "Giving work uses the same pick-and-choose list as messages: everyone, a whole group, or any mix of students.",
          "Families open, download and print the worksheets from their home screen, and you can see who has opened what.",
          "Files are private. Only the family a worksheet was given to can open it, and only while it is given to them.",
          "Tomorrow, day 6, is repeated assignments from the library and the full delivery record."]:
    s.append(Paragraph(b,BL,bulletText="\u2022"))

s.append(Paragraph("What was built today",H1))
s.append(tbl(["Built today","What it means for you"],[
 ["One library","Assignments now opens on your library. Every worksheet lives here once, however many students use it."],
 ["Add many files in one go","Drop the files onto the page or choose them from your computer. Each file shows its own progress bar. PDF, Word, Excel, PowerPoint, pictures and text files are accepted, up to 25 MB each. Anything else is refused with a clear message."],
 ["Titles, folders, topics and years","Each file gets a title, suggested from the file name and easy to change. For each batch you choose a folder (pick an existing one or type a new one), and optionally a topic and a year group. All of these can be changed later for any single file."],
 ["Finding a worksheet","Search by name, folder, topic or year group, or press a folder button to see just that folder. Each folder shows how many worksheets it holds."],
 ["Reuse without uploading again","Every worksheet shows how many students it has been given to. Giving it to someone new is two presses and never needs a second upload."],
 ["Give to students","Tick one worksheet or several, press \"Give to students\", then tick who it is for: everyone, a whole group, or any mix. You can add a note for the family and a date to finish by."],
 ["What families see","Each child's worksheets are listed on the family's home screen, newest first, with New on anything not yet opened, your note and the date to finish by. There are two buttons: one opens the worksheet to read or print, the other downloads it."],
 ["Who has opened what","\"Given to students\" lists everything you have given out. Each entry shows what it was, who it went to, and how many have opened it. Open the entry to see, for each student and each worksheet, who opened it and when."],
 ["Take work back","You can take a single worksheet back from one student, or take back everything given in one go. The family loses it immediately. Your library copy is never affected."],
 ["Remove from the library","Removing a worksheet from the library asks you to confirm first and tells you how many students currently have it."],
 ["On the student's page","Each student's page now lists every worksheet they have been given and whether it has been opened."],
 ["Private files","A worksheet has no public web address. Each time someone opens one, the portal checks who they are, and the link it hands over stops working after one minute. Forwarding a link to someone else does not give them the file."],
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
 ["Repeated assignments from one upload, full delivery record","Next","Day 6, Sat 5 Dec"],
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
 ["Added a PDF and, with it, a file of a kind that is not allowed","The PDF was added to the library. The other file was refused with a clear message."],
 ["Searched for a worksheet, then filtered by folder","The right worksheets were shown each time."],
 ["Changed a worksheet's title","Saved. The file itself was untouched."],
 ["Pressed \"Give to students\" with nobody ticked","Refused, with a clear message. The note and date stayed in place."],
 ["Gave two worksheets to one student","Both appeared on that family's home screen, marked New, with the note and the date to finish by."],
 ["Opened a worksheet as that student's parent, on a phone-sized screen","The real file opened. Download saved it as a file."],
 ["Tried the same file's address as a different family","Refused."],
 ["Tried the same address without signing in","Sent to the sign-in screen."],
 ["A parent tried to look around the library, add a file, delete a file, or give their child a worksheet","Not possible."],
 ["Looked at \"Given to students\" as the tutor","It showed who had opened which worksheet, and when. The student's page showed the same."],
 ["Took a worksheet back","The family lost it immediately. The library still had it."],
 ["Removed a worksheet from the library","It was removed, and the stored file was deleted with it."],
 ["Signed in as the parent of a student who has left","Saw no worksheets."],
 ["Every new screen on a computer and on a phone","No errors, and nothing runs off the side of the screen."],
],[70*mm,W-70*mm]))
s.append(Spacer(1,4)); s.append(Paragraph("All tests used made-up families and sample worksheets, and the tests from days 1 to 4 were run again to make sure nothing was broken. On speed: the Assignments screen appears in about a fifth of a second on the test machine.",SM))

s.append(PageBreak())
s.append(Paragraph("What it looks like",H1))
s.append(Paragraph("On a computer: adding files to the library, the library with two worksheets ticked, choosing who they are for, and the record of who has opened them.",P))
s.append(Spacer(1,6))
s.append(Image("/home/claude/out/day5-computer-screens.jpg",width=W,height=W*1479/1596))
s.append(PageBreak())
s.append(KeepTogether([Paragraph("On a phone: a parent's home screen with their child's worksheets, your library, and the record of what you have given out.",P),
  Spacer(1,6), Image("/home/claude/out/day5-phone-screens.jpg",width=W*0.9,height=W*0.9*1050/1092)]))
s.append(Spacer(1,4)); s.append(Paragraph("All names, details and worksheets shown are made up for testing.",SM))

blk=[Paragraph("What comes next",H1),
     Paragraph("Tomorrow, Saturday 5 December: repeated assignments. You will be able to give the same worksheet again on a repeat, for example every week, from the one copy in your library, and see for any worksheet everyone who has had it.",P)]
s.append(KeepTogether(blk))
doc.build(s,onFirstPage=deco,onLaterPages=deco)
