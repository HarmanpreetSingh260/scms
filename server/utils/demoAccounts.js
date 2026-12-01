const DEMO_STUDENTS = [
  {
    email: 'demo.student@scms-demo.com',
    password: 'DemoStudent123!',
    fullName: 'SCMS Demo Student 1',
    role: 'student'
  },
  {
    email: 'demo.student2@scms-demo.com',
    password: 'DemoStudent456!',
    fullName: 'SCMS Demo Student 2',
    role: 'student'
  }
];

const DEMO_ACCOUNTS = [
  ...DEMO_STUDENTS,
  {
    email: 'demo.teacher@scms-demo.com',
    password: 'DemoTeacher123!',
    fullName: 'SCMS Demo Teacher',
    role: 'teacher'
  },
  {
    email: 'demo.admin@scms-demo.com',
    password: 'DemoAdmin123!',
    fullName: 'SCMS Demo Administrator',
    role: 'admin'
  }
];

const isDemoAccountEmail = (email) => {
  return DEMO_ACCOUNTS.some((account) => account.email === email);
};

const areDemoAccountsEnabled = () => (
  process.env.NODE_ENV === 'development' ||
  process.env.ENABLE_DEMO_ACCOUNTS === 'true'
);

module.exports = {
  DEMO_STUDENTS,
  DEMO_ACCOUNTS,
  isDemoAccountEmail,
  areDemoAccountsEnabled
};
