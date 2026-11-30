const { getSupabase } = require('../config/database');
const {
  notifySemesterFee,
  cancelFutureNotifications,
  notifyFeePaymentReviewed
} = require('../utils/notifications');

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];
const PAYMENT_SELECT = 'id,student_id,semester,amount,payment_reference,status,submitted_at,reviewed_at,student:users!semester_fee_payments_student_id_fkey(id,full_name,email)';

const parseSemester = (value) => {
  const semester = Number(value);
  return Number.isInteger(semester) && SEMESTERS.includes(semester) ? semester : null;
};

const mapPayment = (payment) => ({
  _id: payment.id,
  studentId: payment.student_id,
  student: payment.student ? {
    _id: payment.student.id,
    fullName: payment.student.full_name,
    email: payment.student.email
  } : null,
  semester: payment.semester,
  amount: payment.amount,
  paymentReference: payment.payment_reference,
  status: payment.status,
  submittedAt: payment.submitted_at,
  reviewedAt: payment.reviewed_at
});

exports.getStudentFees = async (req, res) => {
  try {
    const supabase = getSupabase();
    const { data: enrollments, error: enrollmentError } = await supabase
      .from('enrollments')
      .select('course:courses!enrollments_course_id_fkey(semester)')
      .eq('student_id', req.user._id);

    if (enrollmentError) {
      throw enrollmentError;
    }

    const semesters = [...new Set(
      enrollments.map((enrollment) => enrollment.course?.semester).filter(Boolean)
    )].sort((a, b) => a - b);

    if (semesters.length === 0) {
      return res.status(200).json({ success: true, fees: [] });
    }

    const [feeResult, paymentResult] = await Promise.all([
      supabase.from('semester_fees').select('semester,amount,due_at').in('semester', semesters),
      supabase.from('semester_fee_payments').select(PAYMENT_SELECT)
        .eq('student_id', req.user._id).in('semester', semesters)
    ]);

    if (feeResult.error) throw feeResult.error;
    if (paymentResult.error) throw paymentResult.error;

    const feeBySemester = new Map(feeResult.data.map((fee) => [fee.semester, fee]));
    const paymentBySemester = new Map(
      paymentResult.data.map((payment) => [payment.semester, mapPayment(payment)])
    );

    res.status(200).json({
      success: true,
      fees: semesters.map((semester) => ({
        semester,
        amount: feeBySemester.get(semester)?.amount ?? null,
        dueAt: feeBySemester.get(semester)?.due_at ?? null,
        payment: paymentBySemester.get(semester) || null
      }))
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.submitPayment = async (req, res) => {
  try {
    const semester = parseSemester(req.params.semester);
    const body = req.body || {};
    const paymentReference = typeof body.paymentReference === 'string'
      ? body.paymentReference.trim()
      : '';

    if (!semester) {
      return res.status(400).json({ success: false, message: 'Invalid semester' });
    }
    if (!paymentReference || paymentReference.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Enter a payment reference of 1 to 100 characters'
      });
    }

    const supabase = getSupabase();
    const { data: enrollments, error: enrollmentError } = await supabase
      .from('enrollments')
      .select('course_id')
      .eq('student_id', req.user._id);

    if (enrollmentError) throw enrollmentError;
    const courseIds = enrollments.map((enrollment) => enrollment.course_id);
    if (courseIds.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'You must be enrolled in a course in this semester to submit a fee payment'
      });
    }

    const { data: enrolledCourse, error: courseError } = await supabase
      .from('courses')
      .select('id')
      .in('id', courseIds)
      .eq('semester', semester)
      .limit(1)
      .maybeSingle();

    if (courseError) throw courseError;
    if (!enrolledCourse) {
      return res.status(403).json({
        success: false,
        message: 'You must be enrolled in a course in this semester to submit a fee payment'
      });
    }

    const { data: fee, error: feeError } = await supabase
      .from('semester_fees')
      .select('amount')
      .eq('semester', semester)
      .maybeSingle();

    if (feeError) throw feeError;
    if (!fee) {
      return res.status(400).json({
        success: false,
        message: 'The fee for this semester has not been configured yet'
      });
    }

    const { data: existingPayment, error: paymentFindError } = await supabase
      .from('semester_fee_payments')
      .select('id,status')
      .eq('student_id', req.user._id)
      .eq('semester', semester)
      .maybeSingle();

    if (paymentFindError) throw paymentFindError;
    if (existingPayment?.status === 'paid') {
      return res.status(409).json({
        success: false,
        message: 'This semester fee is already marked as paid'
      });
    }
    if (existingPayment?.status === 'pending') {
      return res.status(409).json({
        success: false,
        message: 'Your payment reference is awaiting admin verification'
      });
    }

    const paymentData = {
      amount: fee.amount,
      payment_reference: paymentReference,
      status: 'pending',
      submitted_at: new Date().toISOString(),
      reviewed_at: null,
      reviewed_by: null
    };

    const query = existingPayment
      ? supabase.from('semester_fee_payments')
        .update(paymentData)
        .eq('id', existingPayment.id)
        .eq('status', 'rejected')
      : supabase.from('semester_fee_payments')
        .insert({ ...paymentData, student_id: req.user._id, semester });

    const { data: payment, error } = await query.select(PAYMENT_SELECT).single();
    if (error) {
      if (error.code === '23505') {
        return res.status(409).json({
          success: false,
          message: 'A payment submission already exists for this semester'
        });
      }
      throw error;
    }

    res.status(201).json({
      success: true,
      message: 'Payment reference submitted for admin verification',
      payment: mapPayment(payment)
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAdminFeeOverview = async (req, res) => {
  try {
    const supabase = getSupabase();
    const [feeResult, paymentResult] = await Promise.all([
      supabase.from('semester_fees').select('semester,amount,due_at,updated_at'),
      supabase.from('semester_fee_payments').select(PAYMENT_SELECT)
        .eq('status', 'pending').order('submitted_at', { ascending: true })
    ]);

    if (feeResult.error) throw feeResult.error;
    if (paymentResult.error) throw paymentResult.error;

    const feesBySemester = new Map(feeResult.data.map((fee) => [fee.semester, fee]));
    res.status(200).json({
      success: true,
      semesterFees: SEMESTERS.map((semester) => ({
        semester,
        amount: feesBySemester.get(semester)?.amount ?? null,
        dueAt: feesBySemester.get(semester)?.due_at ?? null,
        updatedAt: feesBySemester.get(semester)?.updated_at ?? null
      })),
      pendingPayments: paymentResult.data.map(mapPayment)
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateSemesterFee = async (req, res) => {
  try {
    const semester = parseSemester(req.params.semester);
    const body = req.body || {};
    const dueAt = typeof body.dueAt === 'string' ? new Date(body.dueAt) : null;
    const amount = typeof body.amount === 'string' || typeof body.amount === 'number'
      ? String(body.amount).trim()
      : '';

    if (!semester) {
      return res.status(400).json({ success: false, message: 'Invalid semester' });
    }
    if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Fee amount must be greater than zero and have at most two decimal places'
      });
    }
    if (!dueAt || Number.isNaN(dueAt.getTime()) || dueAt <= new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Choose a future fee due date and time'
      });
    }

    const { data: fee, error } = await getSupabase()
      .from('semester_fees')
      .upsert({
        semester,
        amount,
        due_at: dueAt.toISOString(),
        updated_by: req.user._id
      }, { onConflict: 'semester' })
      .select('semester,amount,due_at,updated_at')
      .single();

    if (error) throw error;
    await notifySemesterFee(fee);

    res.status(200).json({
      success: true,
      message: `Semester ${semester} fee updated`,
      fee: {
        semester: fee.semester,
        amount: fee.amount,
        dueAt: fee.due_at,
        updatedAt: fee.updated_at
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.reviewPayment = async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!['paid', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Payment status must be paid or rejected'
      });
    }

    const { data: payment, error } = await getSupabase()
      .from('semester_fee_payments')
      .update({
        status,
        reviewed_at: new Date().toISOString(),
        reviewed_by: req.user._id
      })
      .eq('id', req.params.paymentId)
      .eq('status', 'pending')
      .select(PAYMENT_SELECT)
      .maybeSingle();

    if (error) throw error;
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Pending payment not found'
      });
    }
    if (status === 'paid') {
      await cancelFutureNotifications({
        relatedType: 'semester_fee',
        relatedId: payment.semester,
        userId: payment.student_id
      });
    }
    await notifyFeePaymentReviewed(payment);

    res.status(200).json({
      success: true,
      message: `Payment ${status}`,
      payment: mapPayment(payment)
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
