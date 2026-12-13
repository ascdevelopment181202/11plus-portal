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
    c.drawString(18*mm,11*mm,"11+ Tuition Portal  |  Test week pack, 14 to 20 December 2026  |  ASC Development")
    c.drawRightString(A4[0]-18*mm,11*mm,"Page %d"%d.page); c.restoreState()

import os
from reportlab.platypus import CondPageBreak
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,"out")
os.makedirs(OUT,exist_ok=True)
W=A4[0]-36*mm
NUM=S("num",leftIndent=14,bulletIndent=2,spaceAfter=3)
BOX=S("box",fontSize=9.8,leading=14)
H2=S("h2",fontName="Helvetica-Bold",fontSize=11,leading=15,spaceBefore=10,spaceAfter=4)
def steps(items,style=NUM):
    return [Paragraph(t,style,bulletText="%d."%(i+1)) for i,t in enumerate(items)]
def sop(title,items):
    return KeepTogether([Paragraph(title,H2)]+steps(items))
def callout(lines):
    body=[Paragraph(l,BOX) for l in lines]
    t=Table([[body]],colWidths=[W])
    t.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),SOFT),("BOX",(0,0),(-1,-1),0.9,colors.black),
        ("LEFTPADDING",(0,0),(-1,-1),9),("RIGHTPADDING",(0,0),(-1,-1),9),("TOPPADDING",(0,0),(-1,-1),8),("BOTTOMPADDING",(0,0),(-1,-1),8)]))
    return t

doc=SimpleDocTemplate(os.path.join(OUT,"11plus-portal-test-week-pack.pdf"),pagesize=A4,leftMargin=18*mm,rightMargin=18*mm,topMargin=17*mm,bottomMargin=19*mm,
    title="11+ Tuition Portal: test week pack",author="ASC Development")
s=[Spacer(1,20*mm),Paragraph("Your portal: test week",H0),Paragraph("How to sign in, what to try, and how every job is done",H0B),Spacer(1,4),
   Paragraph("Prepared for Maithili, 11+ by Maithili. Prepared by Ayush Chavan, ASC Development. Monday 14 to Sunday 20 December 2026.",SUB),Spacer(1,8),
   Paragraph("The portal is built. This week is yours to try it properly, the way you will actually use it in January. Everything in it at the moment is made up: six pretend families, pretend worksheets and pretend money. Nothing you do this week can affect a real student or a real parent, so please press everything.",P)]

s.append(Paragraph("How to use this pack",H1))
for b in ["<b>Signing in</b> and <b>House rules</b> are the first two pages. Read those before you start.",
          "<b>What to try, day by day</b> is a short list for each day of the week. About twenty minutes a day covers the lot.",
          "<b>How every job is done</b> is the step-by-step instructions for every job you do in a normal week. Keep these: they are the same steps you will follow in January.",
          "<b>Telling me what you find</b> and <b>What is not finished yet</b> are at the back. Have a look at the second one before reporting anything, so you do not waste time on something I already know about."]:
    s.append(Paragraph(b,BL,bulletText="\u2022"))

s.append(Paragraph("Signing in",H1))
s.append(Paragraph("The portal lives at one address. Everyone uses the same one.",P))
s.append(Spacer(1,4))
s.append(callout(["<b>Address:</b> https://11plus-portal.vercel.app",
    "<b>Note from Ayush:</b> I am opening this address up for you before Monday morning. If it asks you to log in to something called Vercel, it is not ready yet, so give me a ring and I will sort it in five minutes."]))
s.append(Spacer(1,8))
s.append(Paragraph("Use any browser on any device. It is built for a phone first, so please do try it on your phone as well as your computer.",P))

s.append(Paragraph("Your sign-in details",H1))
s.append(Paragraph("Every password this week is the same, so there is nothing to remember: <b>portal-test-dec</b>",P))
s.append(Spacer(1,4))
s.append(tbl(["Sign in as","With","What you should see"],[
 ["You, the tutor","tutor@sample.example","Everything. This is the one that matters most."],
 ["A parent with one child","hazel.oakley@sample.example","Rowan Oakley only. Nothing about any other family."],
 ["A parent with two children","jasper.birch@sample.example","Ash and Willow Birch, and nothing about Rowan."],
 ["A parent whose child has left","clementine.maple@sample.example","Nothing at all. This is what a family sees the moment you mark a student as left."],
 ["A child with their own login","Rowan.Oakley","Their own lessons, worksheets and videos, in simpler words, and no invoices."],
 ["A second child","willow.birch","The same for Willow."],
],[38*mm,58*mm,W-96*mm]))
s.append(Spacer(1,5))
s.append(Paragraph("The two children sign in with a username and no email address, which is how you will set up any child who does not have their own email. Password for all six: <b>portal-test-dec</b>",SM))
s.append(Spacer(1,6))
s.append(Paragraph("The quickest way to see both sides at once is to open the portal normally for your tutor login, and open a second private window (Incognito in Chrome, Private in Safari) for a parent. Then you can give a worksheet in one window and watch it appear in the other.",P))

s.append(CondPageBreak(60*mm))
s.append(Paragraph("House rules for the week",H1))
for b in ["<b>Do not type any real child's or parent's name, email or number anywhere.</b> Not even once, and not as a test. Your real list goes in at the end, with me, after you are happy.",
          "Make up anything you need. If you want to test adding a student, call them Test Pupil and use an email address of your own.",
          "<b>Nothing you do reaches anyone.</b> No email, text or WhatsApp is sent to anybody this week. Sending is switched off until we set the service up.",
          "<b>You cannot break it.</b> Delete things, cross out lessons, mark things paid, press the red buttons. It is all pretend data and I can put it back in a minute.",
          "If a screen asks you to type a name to confirm, that is on purpose: those are the three or four actions that cannot be undone.",
          "Try at least a few things on your phone. That is how most parents will use it."]:
    s.append(Paragraph(b,BL,bulletText="•"))

s.append(Paragraph("What to try, day by day",H1))
s.append(Paragraph("None of this is compulsory. If you would rather just use it and see what happens, do that instead: it is a better test. This is here so that nothing important goes unlooked at.",P))
s.append(Spacer(1,5))
s.append(tbl(["Day","Area","What to try"],[
 ["Mon 14","Students","Look through the four sample students. Add a made-up student with a parent and a child login, and note how the sign-in details are handed to you. Mark someone as left, then look at the Ex-students list, then bring them back."],
 ["Tue 15","Schedule","Open December and January. Put a lesson in, change one to a question mark, cross one out. Mark a few days as not teaching, then undo it. Try \"copy this week into next week\". If you have a spreadsheet month handy, try bringing it in."],
 ["Wed 16","Messages and worksheets","Send a message to one student, then to a group, then to everyone. Sign in as a parent and check they see only theirs. Upload two or three worksheets, give them to a couple of students, and set one to repeat for five days."],
 ["Thu 17","Work handed back","Give a worksheet and ask for it back. On your phone, sign in as Jasper and hand it in with a photo. Back as yourself, mark it and return it. Then ask for it to be done again."],
 ["Fri 18","Videos and mock tests","Upload a short video and give it to a student. Watch it as that family and try to find a way to save or forward it. Then write a short mock test, give it, sit it on paper as a parent, and mark it from the photo."],
 ["Sat 19","Invoices","The big one. Go to Invoices, move to January 2027 and press Prepare. Check the sums against the schedule. Change a draft, add a line, send one, mark it paid. Put your real price and bank details into Settings if you are happy to."],
 ["Sun 20","A last look","Open everything held about a family and read it as if a parent had asked. Then go back through anything that bothered you during the week and tell me."],
],[18*mm,32*mm,W-50*mm]))

s.append(PageBreak())
s.append(Paragraph("How every job is done",H1))
s.append(Paragraph("These are the steps for the jobs you do in a normal week. They do not change after this week, so this is worth keeping.",P))

s.append(sop("Adding a new student",[
 "Students, then <b>Add a student</b>.",
 "Type their name and pick the school year. Tick a group, or type a new group name.",
 "Add the parent's name, email and mobile. Add a second parent underneath if there is one.",
 "If the child is to have their own login, type a username. No email is needed for a child.",
 "Press <b>Add student</b>. The sign-in details appear once, with a <b>Copy to send</b> button next to each.",
 "Paste those details into your own WhatsApp or email to the family. The portal does not send them."]))

s.append(sop("Putting the lessons in",[
 "Schedule. Use the arrows to move to the month you want.",
 "Press any empty slot, choose the student, and say whether it is going ahead or not yet confirmed.",
 "Press a slot that already has a name to change the student, mark it as not confirmed, or cross it out.",
 "A crossed-out lesson is never charged. A lesson with a question mark is left off the invoice until you confirm it.",
 "For a holiday, use <b>Mark dates as not teaching</b> and give the first and last date. Every lesson in between is crossed out in one go, and undoing it puts them back as they were.",
 "<b>Copy this week into next week</b> saves retyping. It copies once, when you press it. Nothing repeats by itself."]))

s.append(sop("Sending work to a student or a group",[
 "Assignments. If the worksheet is not in your library yet, drop the files onto the <b>Library</b> tab. Many at once is fine.",
 "Tick the worksheets you want to send, then press <b>Give to students</b>.",
 "Tick the students, or press a group name, or Everyone.",
 "Add a note if you want, and a date to finish by.",
 "<b>Give it again</b> turns one upload into a daily or weekly set: choose the gap and how many times.",
 "<b>Do you want it handed back to you?</b> Say no for ordinary homework. Say yes if you want to see it and mark it.",
 "Press <b>Give to N students</b>. Each family sees only their own."]))

s.append(sop("Marking work that has been handed back",[
 "Assignments, then the <b>To mark</b> tab. The number on the tab is how many are waiting.",
 "Press a row. The photo of their work is on one side, your marking on the other.",
 "Put a mark in if you want one, for example 5 out of 6. You can leave it blank and just write.",
 "Write your feedback in plain words. The family sees exactly what you type.",
 "<b>Save, do not return yet</b> keeps it private so you can come back to it. <b>Return to the family</b> shows it to them.",
 "If the work was not good enough, <b>Ask them to do it again</b>. Their photo and answers are kept for the second go."]))

s.append(CondPageBreak(70*mm))
s.append(sop("Sending a video",[
 "Videos. Drop the files on, as many as you like, at any time.",
 "Tick the videos, press <b>Give to students</b>, tick who they are for.",
 "The family watches inside the portal. There is no link to copy, no download, and their name sits over the picture while it plays.",
 "<b>Given to students</b> shows you who has watched each one and when. That is your answer when a parent says a video never arrived."]))

s.append(sop("Setting and marking a mock test",[
 "Mock tests, then <b>Write a test</b>. Give it a title and the time allowed.",
 "Add each question, its correct answer and your marking notes. Multiple choice, short answer or a written answer.",
 "Use <b>Preview</b> to see it as the student will, then <b>Save and mark as ready</b>.",
 "<b>Give to students</b>, with a date to sit it by.",
 "The family prints the test and an answer sheet, your student writes by hand, and the parent uploads a photo.",
 "You mark it from the photo on one screen, then press <b>Release the result</b>. Nothing is shown to them before that.",
 "If you want a test sat on the computer instead, tick <b>Also allow sitting on screen</b> on that test. Paper is still offered."]))

s.append(sop("Doing the invoices",[
 "Settings first, once: your name, address and bank details, and the price of a lesson.",
 "Invoices. It opens on next month.",
 "Press <b>Prepare invoices</b>. Every student with lessons going ahead gets a draft, one line per lesson.",
 "Read the warning about any lessons still marked with a question mark. Confirm them in the schedule if they are going ahead, then press <b>Bring drafts up to date</b>.",
 "Open any draft to change the number or date, edit a line, or add one, such as a mock test paper or a discount.",
 "<b>Send to the family</b>, or <b>Send all drafts</b> in one go. Each family sees only their own, and can save it as a PDF.",
 "When the money arrives, open the invoice and press <b>Mark as paid</b>.",
 "To change an invoice you have already sent, press <b>Reopen to change it</b> first. It is hidden from the family while you do."]))

s.append(sop("Checking what a family actually received",[
 "Either: open the student's page and read <b>What they have been sent</b>.",
 "Or: Assignments or Videos, <b>Given to students</b>, then <b>Show who has opened it</b> on the send you mean.",
 "Both tell you who opened it and at what time, per family."]))

s.append(sop("When a student leaves",[
 "Open their page and press <b>Mark as left</b>.",
 "Their family can still sign in but sees nothing at all, straight away, including videos.",
 "They move to the Ex-students list, so your current list stays clean.",
 "Their records are kept in case they come back. Settings says for how long, and reminds you when the time is up."]))

s.append(sop("When a parent asks what you hold about them",[
 "Open the student's page and go to <b>This family's records</b>.",
 "<b>See everything held</b> is one page you can print or save as a PDF and send them.",
 "<b>Download as a data file</b> is the same thing in a form a solicitor or the ICO would accept.",
 "If they ask you to delete it: mark the student as left first, then <b>Delete all records for good</b>. You have to type the child's name, and it cannot be undone.",
 "Save a copy of their invoices before deleting if you still need them for your tax return."]))

s.append(PageBreak())
s.append(Paragraph("Telling me what you find",H1))
s.append(Paragraph("Anything at all: things that are broken, things that are confusing, words you would say differently, or things you have thought of since. Small things are welcome. The wording on a button matters as much as anything else.",P))
s.append(Spacer(1,4))
s.append(Paragraph("Send me a WhatsApp or an email whenever something comes up, rather than saving it all to the end. If you can, give me these four things:",P))
s.append(Spacer(1,4))
s.append(callout(["<b>Where:</b> the screen you were on, for example Invoices, or a parent's home screen.",
                  "<b>What you did:</b> \"I pressed Send to the family.\"",
                  "<b>What happened:</b> \"Nothing happened\" or \"It said the price is not valid.\"",
                  "<b>What you expected:</b> \"I thought it would go to Hazel.\"",
                  "A photo of the screen is worth all four and takes two seconds."]))
s.append(Spacer(1,6))
s.append(Paragraph("I will work through them during the week. Anything broken I fix the same day. Anything that is a change rather than a fault, I will tell you what it involves before I start.",P))

s.append(Paragraph("What is not finished yet",H1))
s.append(Paragraph("So you do not spend time reporting these: they are known, and they are waiting on a decision or on me, not on you.",P))
s.append(Spacer(1,4))
s.append(tbl(["What you will notice","Why"],[
 ["Lesson notices do not actually send","The wording, the queue and the record are all built. Sending needs an email service set up on your domain. Until then each notice has \"Open in email\", which fills in your own email ready to send, and \"I have sent this\" to tick it off."],
 ["Only four short sample videos","Where several hundred videos will live is the one decision still open: the portal's own storage on a paid plan, or a video service built for it. I will come to you with the cost of each."],
 ["Invoice numbers look like 202701-01","They run by month and number until you tell me how you want them to look. You can type over any of them."],
 ["Text message and WhatsApp notices are switched off","They stay as an option. They cost per message, so they are off until you decide you want them."],
 ["Nothing has your real branding on it yet","Your name and address appear on invoices as soon as you put them into Settings. Anything else you would like on screen, tell me."],
],[55*mm,W-55*mm]))

s.append(KeepTogether([Paragraph("If something goes wrong",H1),
 tbl(["If","Then"],[
 ["It asks you to log in to Vercel","The address is not open yet. Ring me, it takes five minutes."],
 ["A password does not work","They are all portal-test-dec, all lower case, with the dashes. If it still will not have it, ring me and I will set a new one while you wait."],
 ["A screen looks stuck or out of date","Pull down to refresh on a phone, or press the reload arrow on a computer. If it is still wrong, that is worth reporting."],
 ["A photo will not upload","Check it is a photo or a PDF and under 15 MB. Very large photos from some phones are over that."],
 ["You deleted something you wanted","Tell me. Everything this week is pretend data and I can put it all back."],
 ["Anything else","Ring or WhatsApp me on 07784 071383."],
],[55*mm,W-55*mm])]))
s.append(Spacer(1,10))
s.append(KeepTogether([Paragraph("After this week",H1),
 Paragraph("Once you are happy, we move your real student and parent list across together, you put your own details into Settings, and the portal becomes the one you use. I will walk you through it on a call and hand over the documentation, the code and the administrator access at the same time, as agreed.",P),
 Spacer(1,6),
 Paragraph("Everything named in this pack is a made-up family created for testing. No real student or parent details are in the portal.",SM)]))

doc.build(s,onFirstPage=deco,onLaterPages=deco)
print("built")
