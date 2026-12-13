# Progress report for days 11 to 14. Needs: pip install reportlab. Reads screenshots from reports/out.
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
    c.drawString(18*mm,11*mm,"11+ Tuition Portal  |  Progress report, days 11 to 14  |  ASC Development")
    c.drawRightString(A4[0]-18*mm,11*mm,"Page %d"%d.page); c.restoreState()


import os
from reportlab.platypus import CondPageBreak
from reportlab.lib.utils import ImageReader
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,"out")
W=A4[0]-36*mm
def pic(name,width):
    path=os.path.join(OUT,name); w,h=ImageReader(path).getSize(); return Image(path,width=width,height=width*h/w)
doc=SimpleDocTemplate(os.path.join(OUT,"11plus-portal-progress-days-11-14.pdf"),pagesize=A4,leftMargin=18*mm,rightMargin=18*mm,topMargin=17*mm,bottomMargin=19*mm,
    title="11+ Tuition Portal: progress report, days 11 to 14",author="ASC Development")
s=[Spacer(1,20*mm),Paragraph("Progress report: days 11 to 14",H0),Paragraph("Your new 11+ Tuition Portal: the build is complete",H0B),Spacer(1,4),
   Paragraph("Prepared for Maithili, 11+ by Maithili. Prepared by Ayush Chavan, ASC Development. Sunday 13 December 2026.",SUB),Spacer(1,8),
   Paragraph("This report covers the last four areas of the build, which were completed together today: work handed back through the portal, invoices, data protection, and the documentation and handover pack.",P)]

s.append(Paragraph("In short",H1))
for b in ["All 14 areas of the build are now complete, on the planned final date of Sunday 13 December. The last four were finished together today rather than one a day.",
          "Worksheets can be handed back to you. It works the paper-first way you asked for: the child does the sheet by hand, the parent uploads a photo, and you mark it and write back.",
          "Invoices are made from your schedule in one press, at 35 pounds a lesson, in the layout of your own invoice, and each family sees only its own.",
          "You can show a parent everything the portal holds about their family, and delete a family's records for good once they have left.",
          "The full documentation and handover pack is written.",
          "Next is your review. Nothing real has been entered: every name in this report is made up."]:
    s.append(Paragraph(b,BL,bulletText="•"))

s.append(Paragraph("Work handed back to you",H1))
s.append(tbl(["Built","What it means for you"],[
 ["You choose, worksheet by worksheet","When you give a worksheet you are asked \"Do you want it handed back to you?\". No is the usual answer. Yes, as a photo asks the family for a photo of the finished page. Yes, as a photo or typed also lets the child type answers in the portal."],
 ["Three steps for the family","Print it and do it by hand. Add a photo of each finished page from a phone (a scan or PDF works too). Hand it in. After handing in, nothing can be changed."],
 ["A \"To mark\" list","Assignments has a new tab with a count. Everything handed in waits there, oldest first, so nothing is missed."],
 ["One marking screen","The photo and any typed answers are on one side. On the other you give a mark if you want to (for example 5 out of 6) and write your feedback."],
 ["Nothing is seen until you return it","Save and come back later; the family sees nothing. Return to the family shows them the mark and your comment. You can take it back again."],
 ["Ask for it to be done again","One button reopens the work for the family. Their photos and typing are kept for the second go."],
 ["A record under each student","Each student's page shows every worksheet, whether it was opened, handed in, and marked."],
],[40*mm,W-40*mm]))

s.append(CondPageBreak(70*mm))
s.append(Paragraph("Invoices",H1))
s.append(tbl(["Built","What it means for you"],[
 ["One press prepares the month","Invoices opens on next month. Press Prepare invoices and every student with lessons going ahead gets a draft, with one line for each lesson written as \"11 Plus\" and the date."],
 ["Only lessons that happen are charged","Crossed-out lessons never appear. Lessons still marked with a question mark are left off, and the screen tells you which students that affects."],
 ["Your own layout","Your name and address, INVOICE, bill to \"Parents of\" the student with the school year and email, invoice number and date, your bank details, the lines, Thank you, subtotal, tax rate, tax and total."],
 ["You can adjust any draft","Change the number or date, edit or remove a line, or add one, such as a mock test paper or a discount. If the schedule changes, one press brings the drafts up to date and keeps the lines you added."],
 ["Send one, or all together","A sent invoice appears on that family's home screen for the parents to open or save as a PDF. A child's own login is not shown invoices."],
 ["Fixed once sent","A sent invoice cannot change by accident. To alter one you reopen it, and it is hidden from the family while you do."],
 ["Paid","Mark an invoice as paid and the family sees Paid."],
 ["The price, and price rises","Settings holds the price of a lesson, 35 pounds. \"Change the price from a date\" answers your question about September 2027: each lesson is charged at the price in force on its own date, and nothing already sent changes."],
 ["Your details","Your name, address and bank details are typed in by you in Settings. They are not written anywhere else."],
],[40*mm,W-40*mm]))

s.append(CondPageBreak(70*mm))
s.append(Paragraph("Data protection",H1))
s.append(tbl(["Built","What it means for you"],[
 ["Everything held about a family, on one page","From a student's page you can open, print or save as a PDF everything the portal holds about that child and their parents. This is what you give a parent who asks for a copy of their data."],
 ["Delete a family's records for good","Only for a student who has left, and only after typing the child's name, so it cannot happen by a slip. It removes their details, lessons, messages, work, uploaded photos, results, invoices and logins. Your library is not touched."],
 ["A time limit you set","Settings holds how many months you keep an ex-student's records, 12 to start with. After that the portal reminds you. It never deletes anything by itself."],
 ["A record of what was done","Every copy given and every deletion is noted with the date. A deletion is noted without the child's name."],
 ["A full check of the privacy rules","Every rule that keeps one family's information from another was reviewed and tested again. One weakness was found and closed: a comment you were still writing on a mock test is now stored where only you can reach it until you release the result."],
 ["Documents for you","A draft privacy notice for families, a list of exactly what is held and why, and a list of the companies whose services the portal runs on. All data is held in London."],
],[40*mm,W-40*mm]))

s.append(Paragraph("Speed",H1))
s.append(Paragraph("The portal was filled with a year of made-up data for 50 students (2,800 lessons, nearly 5,000 pieces of work, 100 messages to everyone and 600 invoices) and every screen was timed. Three screens were slower than they should be and were fixed. Moving between sections then took about half a second, and the test data was removed afterwards.",P))

s.append(Paragraph("Documentation and handover pack",H1))
s.append(tbl(["Document","What it is"],[
 ["Feature guide","How every feature works, in plain English, in the order of your menu."],
 ["System overview","How the portal is put together and why, for a developer."],
 ["Database and integrations","Every table, who can see what, where files are kept, and the services used."],
 ["Deployment","How to set it up from nothing and release a change, with the go-live checklist."],
 ["Administrator access","What access exists and where. No passwords are written down anywhere."],
 ["Testing","The automated checks and the full walkthrough."],
 ["Moving your data","The plan for bringing your student and parent list across."],
 ["Data protection","The draft privacy notice, the data list and the list of services."],
 ["Handover checklist","What is handed over, step by step, with the complete source code."],
],[45*mm,W-45*mm]))

s.append(CondPageBreak(90*mm))
s.append(Paragraph("Your requirements: where each one stands",H1))
rows=[
 ["Remove Overview, Progress, Updates and the red issue box","Done","Day 1"],
 ["Fast switching between screens","Done, and timed again today with a year of data","Days 1 and 13"],
 ["Ex-students kept separate, access off","Done","Days 1 and 2"],
 ["Student profiles, parents and logins","Done","Day 2"],
 ["Schedule with no recurring appointments, in clock order","Done","Days 3 and 4"],
 ["Message board where you pick and choose the students","Done","Day 4"],
 ["Lesson notices to parents by email, with a record","Done; automatic sending to be switched on","Day 4"],
 ["Library: upload once, folders, search, reuse; assign to students or groups; download and print","Done","Day 5"],
 ["Repeated assignments from one upload, full delivery record","Done","Day 6"],
 ["Video library with a record under each student","Done","Day 7"],
 ["Videos: portal only, no download or forwarding, leavers lose access, silence trimmed","Done","Day 8"],
 ["Mock tests: your questions, answers, marking notes, time limit, students or groups","Done","Day 9"],
 ["Mock tests sat on paper (or on screen if you allow it), marked by you, results","Done","Day 10"],
 ["Assignments handed in through the portal, with your marks and feedback","Done","Day 11"],
 ["Monthly invoices from the schedule, 35 pounds a lesson, price changes by date","Done","Day 12"],
 ["Children's data secure, confidential, never shared or used for marketing","Done, with a data protection pack","Day 13"],
 ["Documentation, source code, database structure, administrator access, handover","Pack written; handover follows your review","Day 14"],
 ["Answer sheets read and checked automatically","Second part, after launch","To be agreed"],
]
s.append(tbl(["Requirement","Status","When"],rows,[W-85*mm,50*mm,35*mm]))

s.append(CondPageBreak(90*mm))
s.append(Paragraph("How this work was tested",H1))
s.append(tbl(["Test","Result"],[
 ["Gave a worksheet and asked for it back, then opened it as the parent on a phone","\"To hand in\" was shown with three clear steps."],
 ["Uploaded a file that was not a photo or PDF","Refused, with a plain explanation."],
 ["Added a photo, typed an answer, closed and reopened the page","Both were still there."],
 ["Handed in, then tried to change it","Nothing could be added, removed or retyped."],
 ["Another family tried to open the work, the photo, or the marking screen","Refused every time."],
 ["Saved a mark and comment without returning it","The family still saw only \"Handed in\"."],
 ["Returned it","The family saw 5 out of 6 and the comment."],
 ["Asked for the work to be done again","The family could add to it and hand in again, with their earlier work kept."],
 ["Prepared January's invoices from the sample schedule","Three drafts: four lessons 140.00; three going ahead and one unconfirmed 105.00; three with one crossed out 105.00. 350.00 in all."],
 ["Pressed Prepare a second time","No duplicates."],
 ["Added a line and a discount to a draft, then removed the discount","The total followed each change exactly."],
 ["Opened the PDF","A proper PDF with the same figures."],
 ["Looked for a draft as the parent","Not shown, and its PDF could not be fetched."],
 ["Sent it","That family's parent saw it. Another parent and the child's own login could not open it or its PDF."],
 ["Tried to change a sent invoice","Refused until it was reopened."],
 ["Set a price of 40 pounds from 15 January and brought drafts up to date","Lessons before the 15th stayed at 35, later ones became 40, and the hand-added line was kept."],
 ["Opened everything held about a family and downloaded it","Complete and correct. A parent could not fetch it."],
 ["Tried to delete a current student","Not offered."],
 ["Deleted an ex-student after typing the name","The record, the invoice, the lesson and the parent's login were all gone."],
 ["Every screen on a computer and on a phone, from sign-in to handover","No errors, and nothing runs off the side of the screen."],
],[70*mm,W-70*mm]))
s.append(Spacer(1,4)); s.append(Paragraph("All tests used made-up families. Every test from days 1 to 10 was run again to make sure nothing was broken: 28 privacy tests and the full walkthrough all passed.",SM))

s.append(PageBreak())
s.append(Paragraph("What it looks like",H1))
s.append(Paragraph("Handing work in on a parent's phone: the steps, ready to hand in, and your feedback once returned.",P)); s.append(Spacer(1,6))
s.append(pic("d11-phone.jpg",W*0.92))
s.append(PageBreak())
s.append(Paragraph("Your \"To mark\" list and the marking screen.",P)); s.append(Spacer(1,6))
s.append(pic("d11-tomark.jpg",W)); s.append(Spacer(1,8)); s.append(pic("d11-marking.jpg",W))
s.append(PageBreak())
s.append(Paragraph("Invoices for a month, and one draft with its lines.",P)); s.append(Spacer(1,6))
s.append(pic("d12-month.jpg",W*0.9)); s.append(Spacer(1,8)); s.append(pic("d12-draft.jpg",W*0.9))
s.append(PageBreak())
s.append(Paragraph("The PDF a family saves, and the invoice on a parent's phone.",P)); s.append(Spacer(1,6))
s.append(Table([[pic("d12-pdf-1.png",W*0.5),pic("d12-phone.jpg",W*0.44)]],colWidths=[W*0.53,W*0.47],style=TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("BOX",(0,0),(0,0),0.5,LINE)])))
s.append(PageBreak())
s.append(Paragraph("Everything held about a family, and Settings.",P)); s.append(Spacer(1,6))
s.append(pic("d13-record.jpg",W*0.8)); s.append(Spacer(1,8)); s.append(pic("d13-settings.jpg",W*0.8))
s.append(Spacer(1,4)); s.append(Paragraph("All names, details, bank details and prices shown are made up for testing. The handwriting on the sample worksheet was added by the test.",SM))

s.append(KeepTogether([Paragraph("What comes next",H1),
  Paragraph("The build is complete and ready for you to look through. From tomorrow until Sunday 20 December the time is for your review: anything you would like changed or made clearer is dealt with as it comes up. Your real student and parent list is moved across only after you are happy, and I will arrange the handover with you then.",P)]))
doc.build(s,onFirstPage=deco,onLaterPages=deco)
print("ok")
