from build import page

def legal_shell(title, updated, body):
    return f"""
<section class="page-hero">
  <div class="wrap wrap-narrow">
    <div class="breadcrumb"><a href="index.html">Home</a> / {title}</div>
    <h1>{title}</h1>
    <p class="muted" style="font-size:13.5px;">Last updated: {updated}</p>
  </div>
</section>
<section class="section">
  <div class="wrap wrap-narrow" style="font-size:15px;">
    {body}
  </div>
</section>
"""

privacy_body = """
<p>NextGen Digital Hub ("we", "us", "our") is committed to protecting the privacy of everyone who interacts with our programmes and this website, including learners, parents/guardians, volunteers, donors, and partners.</p>
<h3>Information we collect</h3>
<p>We collect information you provide directly — such as your name, contact details, school, and enrolment information — when you register for a course, apply to volunteer, donate, or contact us. For learners under 18, we collect a parent or guardian's contact details as part of enrolment. We also collect limited technical data (such as browser type and pages visited) to keep this website secure and working well.</p>
<h3>How we use your information</h3>
<ul>
  <li>To deliver and administer our training programmes and certificates</li>
  <li>To communicate with you about courses, events, or your donation</li>
  <li>To report anonymised, aggregate impact data to donors and partners</li>
  <li>To meet legal, safeguarding, and reporting obligations</li>
</ul>
<p>We do not sell personal information. We share information only with trusted partners (such as certifying bodies or funders requiring proof of programme delivery) and only as needed, and always with appropriate safeguards.</p>
<h3>Children's data</h3>
<p>Many of our learners are minors. We collect only the information necessary to deliver training safely, require parental/guardian consent for enrolment of minors, and apply extra care to any content or communication involving young people.</p>
<h3>Your rights</h3>
<p>You may request a copy of the personal data we hold about you, ask us to correct inaccurate data, or request deletion of your account and data, subject to legal and safeguarding record-keeping requirements. Contact us at <strong>privacy@nextgendigitalhub.org</strong> (placeholder — update before publishing) to exercise these rights.</p>
<h3>Data security</h3>
<p>We apply reasonable technical and organizational measures to protect personal information, including access controls and encrypted storage where systems support it. No system is completely secure, and we encourage you to contact us promptly if you suspect any misuse of your data.</p>
<h3>Changes to this policy</h3>
<p>We may update this policy from time to time. Material changes will be posted on this page with an updated date.</p>
<h3>Contact</h3>
<p>Questions about this policy can be sent to <strong>privacy@nextgendigitalhub.org</strong> or via our <a href="contact.html">contact page</a>.</p>
"""

terms_body = """
<p>These Terms of Use govern your access to and use of the NextGen Digital Hub website and participation in our programmes. By using this site or enrolling in a course, you agree to these terms.</p>
<h3>Eligibility &amp; enrolment</h3>
<p>Programmes are open to eligible Kenyan youth per the criteria listed on our Programs page. Enrolment of minors requires parental or guardian consent. We reserve the right to decline or discontinue enrolment where conduct policies are breached.</p>
<h3>Acceptable use</h3>
<p>You agree not to misuse this website — including attempting unauthorized access to systems, uploading harmful content, or using the site for unlawful purposes. Course participants are expected to follow our code of conduct, provided at enrolment.</p>
<h3>Certificates</h3>
<p>Certificates issued reflect completion of the stated programme requirements at the time of issue and are verifiable via the certificate ID and QR code. Misrepresenting or altering a certificate is a violation of these terms.</p>
<h3>Donations</h3>
<p>Donations are used to support NextGen Digital Hub's programmes as described on our Donate page. Donation receipts are issued on request. Refunds of donations are considered on a case-by-case basis — contact us within 14 days of a mistaken donation.</p>
<h3>Intellectual property</h3>
<p>Website content, curriculum materials, and branding are the property of NextGen Digital Hub or its licensors and may not be reproduced commercially without written permission.</p>
<h3>Limitation of liability</h3>
<p>NextGen Digital Hub provides this website and its programmes on an "as is" basis and does not guarantee specific employment or income outcomes from participation. To the extent permitted by law, we are not liable for indirect or consequential damages arising from use of this site.</p>
<h3>Governing law</h3>
<p>These terms are governed by the laws of Kenya.</p>
<h3>Contact</h3>
<p>Questions about these terms can be directed to our <a href="contact.html">contact page</a>.</p>
"""

cookies_body = """
<p>This website uses cookies and similar technologies to keep the site working well and, where enabled, to understand how visitors use it.</p>
<h3>Types of cookies we use</h3>
<ul>
  <li><strong>Essential cookies</strong> — required for basic site functionality, such as remembering your dark/light theme preference.</li>
  <li><strong>Analytics cookies</strong> — help us understand aggregate visitor behaviour so we can improve the site. These are only set with your consent where required by law.</li>
</ul>
<h3>Managing cookies</h3>
<p>You can control or delete cookies through your browser settings at any time. Disabling non-essential cookies will not prevent you from using the core features of this site.</p>
<h3>Third-party content</h3>
<p>Some pages embed third-party content (such as maps) that may set their own cookies according to their own privacy policies.</p>
<h3>Contact</h3>
<p>Questions about our use of cookies can be sent via our <a href="contact.html">contact page</a>.</p>
"""

accessibility_body = """
<p>NextGen Digital Hub is committed to making this website usable by as many people as possible, including people with disabilities.</p>
<h3>Our approach</h3>
<ul>
  <li>We target WCAG 2.2 Level AA conformance across this site</li>
  <li>Semantic HTML, visible keyboard focus states, and skip-to-content navigation</li>
  <li>Colour combinations checked for sufficient contrast in both light and dark themes</li>
  <li>Reduced-motion support for visitors who prefer minimal animation</li>
  <li>Descriptive alt text on meaningful images</li>
</ul>
<h3>Known limitations</h3>
<p>We are continually improving accessibility. If you encounter a barrier using this site — including with forms, navigation, or embedded content such as the map on our Contact page — please let us know so we can fix it.</p>
<h3>Feedback</h3>
<p>Contact us via our <a href="contact.html">contact page</a> or email <strong>accessibility@nextgendigitalhub.org</strong> (placeholder — update before publishing) if you need information on this site in an alternative format, or want to report an accessibility issue.</p>
"""

page("privacy.html", "Privacy Policy — NextGen Digital Hub",
     "Read NextGen Digital Hub's privacy policy covering how we collect, use, and protect personal data for learners, donors, volunteers, and partners.",
     legal_shell("Privacy Policy", "August 15, 2026", privacy_body))

page("terms.html", "Terms of Use — NextGen Digital Hub",
     "Terms of Use governing access to the NextGen Digital Hub website and participation in our programmes.",
     legal_shell("Terms of Use", "August 15, 2026", terms_body))

page("cookies.html", "Cookie Policy — NextGen Digital Hub",
     "Learn how NextGen Digital Hub uses cookies on this website and how to manage your preferences.",
     legal_shell("Cookie Policy", "August 15, 2026", cookies_body))

page("accessibility.html", "Accessibility Statement — NextGen Digital Hub",
     "NextGen Digital Hub's accessibility statement, including our WCAG 2.2 AA approach and how to report issues.",
     legal_shell("Accessibility Statement", "August 15, 2026", accessibility_body))
