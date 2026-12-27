const courseraTerms = {
  label: "Coursera Terms of Use",
  href: "https://www.coursera.org/about/terms",
};
const edxTerms = {
  label: "edX Terms of Service",
  href: "https://www.edx.org/edx-terms-service",
};

type Policy = {
  summary: string;
  sections: { heading: string; paragraphs: string[] }[];
  references: { label: string; href: string }[];
  action: { label: string; href: string };
};

export const policies: Record<string, Policy> = {
  terms: {
    summary:
      "What to expect when you create an account, enroll in a course or submit an assessment.",
    sections: [
      {
        heading: "Your account",
        paragraphs: [
          "Use an email address you control. Keep your sign-in details private and sign out on shared devices. If you lose access, use Forgot password on the sign-in page.",
          "Use the same account for enrollment and study. Your courses, assessment attempts and payment history are tied to that account.",
        ],
      },
      {
        heading: "Course access and materials",
        paragraphs: [
          "Before enrolling, check the course language, level, requirements, curriculum and price. A preview lets you sample selected lessons. Enrollment gives you access to the course through My Courses.",
          "Use lesson files for your own study. Before sharing a video, publishing a solution or reusing slides in a course of your own, check the creator’s license or obtain permission. A download button alone does not grant permission to redistribute a file.",
        ],
      },
      {
        heading: "Quizzes and certificates",
        paragraphs: [
          "Read the instructions, time limit and attempt rules before you begin. Submit your own work and use only the resources allowed for that assessment. Keep answer keys and other students’ submissions private.",
          "Some courses offer a completion certificate. Check the requirements for your course before enrolling. A course certificate records completion and does not by itself establish academic credit or professional accreditation.",
        ],
      },
      {
        heading: "Feedback and participation",
        paragraphs: [
          "Base feedback on your experience of the course. Describe the lesson and the issue clearly so the instructor can act on it. Leave personal contact details, payment identifiers and private conversations out of public reviews.",
        ],
      },
    ],
    action: { label: "Browse courses", href: "/courses" },
    references: [courseraTerms, edxTerms],
  },
  privacy: {
    summary:
      "How account details, course activity and browser storage support your learning experience.",
    sections: [
      {
        heading: "Account and enrollment information",
        paragraphs: [
          "Your name and email identify your account. If you add a profile picture, the system uses Cloudinary to store the image. Google sign-in involves Google in the authentication process.",
          "The instructor’s student list shows enrolled learners’ names, profile images when available, enrollment dates and course status. Check your profile before adding a photo or information you would prefer to keep private.",
        ],
      },
      {
        heading: "Learning and assessment data",
        paragraphs: [
          "Lesson progress and saved video positions help you resume studying. Quiz attempts, answers and scores support grading and result review.",
          "A quiz may ask you to check your camera before starting. Your browser controls camera permission. You can stop the camera during the precheck or change the site permission in your browser. A required camera check may prevent you from starting if access is blocked.",
        ],
      },
      {
        heading: "Payments and uploaded files",
        paragraphs: [
          "Order references, course details, amounts and payment status help match a transaction to an enrollment. A SePay checkout uses the payment provider to process the order. Keep invoice PDFs private because they can include buyer and order details.",
          "Course covers use Cloudinary. Videos and documents uploaded through the lesson file picker use the application’s media storage. Processing an MP4 can also create a thumbnail and several video resolutions.",
        ],
      },
      {
        heading: "Cookies and browser storage",
        paragraphs: [
          "A session cookie named refreshToken helps keep you signed in. Local storage remembers your theme. Session storage can remember the page to return to after Google sign-in and help the checkout recognize a repeated request.",
          "Use Settings to review your account and appearance. Clearing site data can sign you out and reset browser preferences. It does not erase courses, payments or quiz attempts stored on the server.",
        ],
      },
    ],
    action: { label: "Open settings", href: "/settings" },
    references: [
      {
        label: "Coursera Privacy Notice",
        href: "https://www.coursera.org/about/privacy",
      },
      {
        label: "Vietnam’s Law on Personal Data Protection (Vietnamese)",
        href: "https://vanban.chinhphu.vn/default.aspx?classid=1&docid=214590&pageid=27160&typegroupid=3",
      },
    ],
  },
  payments: {
    summary:
      "Check the enrollment price, follow a pending payment and understand the difference between cancellation and a refund.",
    sections: [
      {
        heading: "Before you confirm",
        paragraphs: [
          "Check that the course and account are correct. For a paid course, compare the final amount in VND with the price you expected after any promotion. If the amount differs, return to the course page before continuing.",
          "Free enrollment needs no payment. The current checkout offers test payment options. A simulated success is a practice transaction. Do not send real money to complete a simulation or sandbox exercise.",
        ],
      },
      {
        heading: "If a payment is pending",
        paragraphs: [
          "A pending status means the system has not confirmed the outcome. On the SePay return page, choose Check payment again, then look for the matching order in My Payments. Avoid starting a second payment while the first may still complete.",
          "If the order shows Paid, check My Courses using the account that placed the order. If access is missing, keep the order reference, course name, amount and transaction time for follow-up.",
        ],
      },
      {
        heading: "Cancellation and refunds",
        paragraphs: [
          "When checkout offers Cancel and create new payment, it replaces the pending order. Cancelling a pending order does not reverse a completed charge.",
          "If you see a real debit you did not expect, check the transaction with your bank or payment provider using its official support channel. Keep the reference number and redact unrelated transactions before sharing evidence. Never share a password or one-time code.",
          "This guide does not promise a refund, set a deadline or limit rights that may apply to a purchase. Refund terms published by other course platforms apply to their own services.",
        ],
      },
      {
        heading: "PDF receipts",
        paragraphs: [
          "Open My Payments and find the paid order. Use Download invoice (PDF) when available. A document marked Invoice preview is for a simulated payment. Keep it separate from records of real purchases.",
        ],
      },
    ],
    action: { label: "View my payments", href: "/my-payments" },
    references: [
      courseraTerms,
      {
        label: "Vietnam’s Law on Protection of Consumers’ Rights (Vietnamese)",
        href: "https://vanban.chinhphu.vn/?docid=208363&pageid=27160",
      },
    ],
  },
  instructors: {
    summary:
      "Practical publishing guidelines for accurate course listings, original teaching materials and fair assessments.",
    sections: [
      {
        heading: "Describe the course accurately",
        paragraphs: [
          "Name the project or skill students will practice. State the teaching language, experience level, prerequisites and any paid tools learners will need. Describe outcomes that students can demonstrate by the final lesson.",
          "Check the regular price and the discounted price before starting a promotion. In Promotions, verify the selected courses and campaign dates. Avoid claims about guaranteed jobs, earnings or qualifications.",
        ],
      },
      {
        heading: "Use content you can share",
        paragraphs: [
          "Use material you created or have permission to distribute. Check licenses for code samples, diagrams, music, screenshots and third-party datasets. Include required credits and license notices with the relevant files.",
          "Record demonstrations with sample accounts and fictional data. Remove API keys, browser notifications, student names and private messages from recordings and downloadable projects. Check any lessons available as public previews especially carefully.",
        ],
      },
      {
        heading: "Build lessons students can follow",
        paragraphs: [
          "Give each section a clear goal and arrange lessons in the order students need them. For programming courses, list the runtime and package versions, setup commands and expected output. Test the instructions from a clean project.",
          "Use readable text in screen recordings and explain important visual changes aloud. Provide captions, a transcript or written steps where possible. Check attachments and external links from the learner’s perspective.",
        ],
      },
      {
        heading: "Assess and submit",
        paragraphs: [
          "Connect questions to the skills taught in the course. Review correct answers, points, time limits and passing thresholds. Keep solutions out of files that learners can open before a graded attempt.",
          "Use Preview to verify the listing and course materials before submitting. Check My Courses for the review status. If changes are requested, address the feedback and preview the revised lessons before submitting again.",
        ],
      },
    ],
    action: {
      label: "Open the course creation guide",
      href: "/instructor/guide",
    },
    references: [edxTerms, courseraTerms],
  },
};
