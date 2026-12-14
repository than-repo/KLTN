"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { formatEnumLabel } from "@/lib/format-enum-label";
import { formatPaymentMethod } from "@/features/payments/utils/payment-labels";
import { RoleProtectedRoute } from "@/features/auth/components/role-protected-route";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { CourseImage } from "@/features/courses/components/course-image";
import { CoursePrice } from "@/features/courses/components/course-price";
import type { PublicCourse } from "@/features/courses/types/course";
import { formatCourseDuration } from "@/features/courses/utils/course-data";
import {
  enrollInCourse,
  getCourseEnrollmentStatus,
} from "@/features/enrollments/api/enrollment-api";
import { ApiError } from "@/lib/api/client";

import {
  confirmSimulationPayment,
  createSepayPayment,
  createSimulationPayment,
  failSimulationPayment,
  getActiveCheckoutPayment,
  getSepayRetry,
  recoverCheckoutEnrollment,
  replaceSepayPayment,
} from "../api/payment-api";
import type {
  ActiveCheckoutPayment,
  CreateSepayPaymentResult,
  SepayPendingPayment,
  SimulationPaymentResult,
} from "../types/payment";

type SepayCheckoutProps = {
  course: PublicCourse;
};

type CheckoutMethod = "simulation" | "sepay";
type BusyAction =
  | "checking"
  | "free"
  | "simulation-create"
  | "simulation-confirm"
  | "simulation-fail"
  | "sepay"
  | "sepay-replace"
  | "refresh"
  | "enrollment"
  | null;

export function SepayCheckout({ course }: SepayCheckoutProps) {
  return (
    <RoleProtectedRoute allowedRoles={["LEARNER"]} fallbackHref="/courses">
      <PaymentCheckoutContent course={course} key={course.id} />
    </RoleProtectedRoute>
  );
}

function PaymentCheckoutContent({ course }: SepayCheckoutProps) {
  const router = useRouter();
  const { accessToken, invalidateSession, user } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [sepayRetry, setSepayRetry] =
    useState<ReturnType<typeof getSepayRetry>>(null);
  const [method, setMethod] = useState<CheckoutMethod>("simulation");
  const [busyAction, setBusyAction] = useState<BusyAction>("checking");
  const [simulationPayment, setSimulationPayment] =
    useState<SimulationPaymentResult | null>(null);
  const [activePayment, setActivePayment] =
    useState<ActiveCheckoutPayment | null>(null);
  const [showPaymentDetails, setShowPaymentDetails] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const isFree = !course.price || course.price <= 0;
  const paymentHref = `/courses/${course.slug}/payment`;
  const isBusy = busyAction !== "checking" && busyAction !== null;
  const isChecking = busyAction === "checking";
  const pendingSepayPayment =
    activePayment?.status === "PENDING" &&
    activePayment.paymentMethod === "SEPAY"
      ? {
          amount: activePayment.amount,
          paymentId: activePayment.id,
          txnRef: activePayment.txnRef,
        }
      : null;
  const paidPayment = activePayment?.status === "PAID" ? activePayment : null;
  const hasBlockingPayment = activePayment !== null;
  const qrCells = useMemo(
    () =>
      buildQrCells(
        `${simulationPayment?.payment.id ?? course.id}:${simulationPayment?.payment.txnRef ?? course.slug}`,
      ),
    [
      course.id,
      course.slug,
      simulationPayment?.payment.id,
      simulationPayment?.payment.txnRef,
    ],
  );

  const applyCheckoutPayment = useCallback(
    (payment: ActiveCheckoutPayment | null) => {
      setActivePayment(payment);
      if (
        payment?.status === "PENDING" &&
        payment.paymentMethod === "SIMULATION"
      ) {
        setMethod("simulation");
        setSimulationPayment({ payment, status: "pending" });
      } else {
        setSimulationPayment(null);
        if (payment?.paymentMethod === "SEPAY") setMethod("sepay");
      }
    },
    [],
  );

  useEffect(() => {
    if (!accessToken) {
      return;
    }

    let isMounted = true;
    const learnerId = user?.id;

    getCourseEnrollmentStatus(course.id, accessToken)
      .then(async (result) => {
        if (!isMounted) return;
        if (result.enrolled) {
          router.replace(`/courses/${course.slug}?enrolled=existing`);
          return;
        }
        if (!isFree) {
          const payment = await getActiveCheckoutPayment(
            course.id,
            accessToken,
          );
          if (isMounted) {
            applyCheckoutPayment(payment);
            setSepayRetry(
              learnerId ? getSepayRetry(learnerId, course.id) : null,
            );
          }
        }
      })
      .catch((statusError) => {
        if (!isMounted) {
          return;
        }

        if (statusError instanceof ApiError && statusError.statusCode === 401) {
          invalidateSession(accessToken);
          return;
        }

        setError(
          statusError instanceof ApiError && statusError.statusCode === 429
            ? "Too many requests. Please wait before trying again."
            : "Unable to check your enrollment or payment status.",
        );
      })
      .finally(() => {
        if (isMounted) {
          setBusyAction(null);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [
    accessToken,
    applyCheckoutPayment,
    course.id,
    course.slug,
    invalidateSession,
    isFree,
    router,
    user?.id,
  ]);

  async function handlePrimaryAction() {
    if (!accessToken || !user) {
      router.replace(`/auth?next=${encodeURIComponent(paymentHref)}`);
      return;
    }

    setError(null);

    try {
      if (isFree) {
        setBusyAction("free");
        await enrollInCourse(course.id, accessToken);
        router.replace(`/courses/${course.slug}?enrolled=success`);
        return;
      }

      if (method === "simulation") {
        setBusyAction("simulation-create");
        const payment = await createSimulationPayment(
          { courseId: course.id },
          accessToken,
          user.id,
        );

        applyCheckoutPayment({ ...payment.payment, status: "PENDING" });
        return;
      }

      if (method === "sepay") {
        setBusyAction("sepay");
        await submitSepayCheckout(accessToken, user.id);
      }
    } catch (paymentError) {
      await handlePaymentActionError(paymentError, accessToken);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSimulationConfirm() {
    if (!accessToken || !user || !simulationPayment) {
      return;
    }

    setBusyAction("simulation-confirm");
    setError(null);

    try {
      const result = await confirmSimulationPayment(
        simulationPayment.payment.id,
        accessToken,
        user.id,
      );

      applyCheckoutPayment({ ...result.payment, status: "PAID" });
      await checkEnrollment(accessToken);
    } catch (paymentError) {
      await handlePaymentActionError(paymentError, accessToken);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSimulationFail() {
    if (!accessToken || !user || !simulationPayment) {
      return;
    }

    setBusyAction("simulation-fail");
    setError(null);

    try {
      const result = await failSimulationPayment(
        simulationPayment.payment.id,
        accessToken,
        user.id,
      );

      setActivePayment(null);
      setSimulationPayment(result);
      setError("Simulated payment failed. You can start a new simulation.");
    } catch (paymentError) {
      await handlePaymentActionError(paymentError, accessToken);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleReplacePendingSepayPayment() {
    if (!accessToken || !user || !pendingSepayPayment) {
      return;
    }

    setBusyAction("sepay-replace");
    setError(null);

    try {
      await submitSepayReplacement(
        pendingSepayPayment.paymentId,
        accessToken,
        user.id,
      );
    } catch (paymentError) {
      await handlePaymentActionError(paymentError, accessToken);
    } finally {
      setBusyAction(null);
    }
  }

  async function submitSepayReplacement(
    paymentId: string,
    token: string,
    learnerId: string,
  ) {
    try {
      const payment = await replaceSepayPayment(
        paymentId,
        token,
        learnerId,
        course.id,
      );
      await openCurrentSepayCheckout(payment, token);
    } finally {
      setSepayRetry(getSepayRetry(learnerId, course.id));
    }
  }

  async function submitSepayCheckout(token: string, learnerId: string) {
    try {
      const payment = await createSepayPayment(
        { courseId: course.id },
        token,
        learnerId,
      );
      await openCurrentSepayCheckout(payment, token);
    } finally {
      setSepayRetry(getSepayRetry(learnerId, course.id));
    }
  }

  async function openCurrentSepayCheckout(
    payment: CreateSepayPaymentResult,
    token: string,
  ) {
    const current = await refreshCheckoutPayment(token);
    if (current?.id === payment.paymentId && current.status === "PENDING") {
      openSepayCheckout(payment);
    }
  }

  async function handleRetrySepayCheckout() {
    if (!accessToken || !user || !sepayRetry) return;
    setBusyAction("sepay");
    setError(null);
    try {
      if (sepayRetry.operation === "replace") {
        await submitSepayReplacement(sepayRetry.target, accessToken, user.id);
      } else {
        await submitSepayCheckout(accessToken, user.id);
      }
    } catch (paymentError) {
      await handlePaymentActionError(paymentError, accessToken);
    } finally {
      setBusyAction(null);
    }
  }

  async function refreshCheckoutPayment(token: string) {
    const payment = await getActiveCheckoutPayment(course.id, token);
    applyCheckoutPayment(payment);
    return payment;
  }

  async function checkEnrollment(token: string) {
    const { enrolled } = await getCourseEnrollmentStatus(course.id, token);
    if (enrolled) router.replace(`/courses/${course.slug}?enrolled=success`);
    return enrolled;
  }

  async function handleRefreshPayment() {
    if (!accessToken) return;
    setBusyAction("refresh");
    setError(null);
    try {
      await refreshCheckoutPayment(accessToken);
      setShowPaymentDetails(true);
    } catch (paymentError) {
      handleCheckoutError(paymentError);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRecoverEnrollment() {
    if (!accessToken) return;
    setBusyAction("enrollment");
    setError(null);
    try {
      await recoverCheckoutEnrollment(course.id, accessToken);
      if (!(await checkEnrollment(accessToken))) {
        setError("Payment is confirmed. Course access is still unavailable.");
      }
    } catch (paymentError) {
      handleCheckoutError(paymentError);
    } finally {
      setBusyAction(null);
    }
  }

  async function handlePaymentActionError(
    paymentError: unknown,
    token: string,
  ) {
    if (
      !isFree &&
      paymentError instanceof ApiError &&
      [400, 404, 408, 409].includes(paymentError.statusCode)
    ) {
      try {
        const payment = await refreshCheckoutPayment(token);
        if (
          payment &&
          (payment.id !== activePayment?.id ||
            payment.status !== activePayment?.status)
        ) {
          return;
        }
      } catch {
        // Keep the original action error when checkout status cannot be refreshed.
      }
    }
    handleCheckoutError(paymentError);
  }

  function openSepayCheckout(payment: CreateSepayPaymentResult) {
    if (!formRef.current) {
      setError("The SePay checkout form could not be prepared.");
      return;
    }

    formRef.current.action = payment.checkoutForm.actionUrl;
    formRef.current.method = payment.checkoutForm.method;

    const fieldsContainer = formRef.current.querySelector("#sepay-fields");
    if (!fieldsContainer) {
      setError("The SePay checkout form could not be prepared.");
      return;
    }

    fieldsContainer.innerHTML = "";
    Object.entries(payment.checkoutForm.fields).forEach(([key, value]) => {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = key;
      input.value = value;
      fieldsContainer.appendChild(input);
    });

    formRef.current.submit();
  }

  function handleCheckoutError(paymentError: unknown) {
    if (paymentError instanceof ApiError && paymentError.statusCode === 401) {
      if (accessToken) invalidateSession(accessToken);
      return;
    }

    setError(
      paymentError instanceof ApiError && paymentError.statusCode === 429
        ? "Too many requests. Please wait before trying again."
        : paymentError instanceof Error
          ? paymentError.message
          : "Payment could not be processed.",
    );
  }

  function resetSimulation() {
    setSimulationPayment(null);
    setError(null);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-12 lg:gap-6">
      <header className="order-1 lg:col-span-full">
        <p className="text-sm font-semibold text-primary">
          {isFree ? "Free enrollment" : "Course payment"}
        </p>
        <h1 className="mt-1 max-w-2xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          Confirm your enrollment
        </h1>
        <p className="mt-2 leading-7 text-muted-foreground">
          {isFree
            ? "Review the course details and confirm your free enrollment."
            : "Review the course details and choose a test payment method."}
        </p>
      </header>

      <div className="order-3 min-w-0 rounded-xl border border-border bg-card p-4 sm:p-6 lg:order-2 lg:col-span-7">
        {!isFree ? (
          <section>
            <h2 className="text-lg font-semibold">Payment method</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <PaymentMethodButton
                description="Test checkout in the local payment simulator."
                disabled={isChecking || isBusy || hasBlockingPayment}
                isSelected={method === "simulation"}
                label="Simulation"
                onClick={() => setMethod("simulation")}
              />
              <PaymentMethodButton
                description="Continue to the SePay sandbox."
                disabled={isChecking || isBusy || hasBlockingPayment}
                isSelected={method === "sepay"}
                label="SePay Test"
                onClick={() => setMethod("sepay")}
              />
            </div>
          </section>
        ) : null}

        {paidPayment ? (
          <section className="mt-6 rounded-lg border border-primary/20 bg-primary/5 p-4">
            <h2 className="font-semibold">Payment confirmed</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              This course has already been paid for. Check course access using
              your existing payment.
            </p>
            <button
              className="mt-4 inline-flex min-h-11 items-center rounded-full border border-primary px-5 text-sm font-semibold text-primary disabled:opacity-60"
              disabled={isChecking || isBusy}
              onClick={handleRecoverEnrollment}
              type="button"
            >
              {busyAction === "enrollment"
                ? "Checking course access..."
                : "Check course access"}
            </button>
          </section>
        ) : null}

        {pendingSepayPayment ? (
          <PendingSepayNotice
            busy={isChecking || isBusy}
            isReplacing={busyAction === "sepay-replace"}
            onReplace={handleReplacePendingSepayPayment}
            payment={pendingSepayPayment}
            showSummary={!showPaymentDetails}
          />
        ) : null}

        {activePayment || showPaymentDetails ? (
          <section className="mt-4">
            {pendingSepayPayment && sepayRetry ? (
              <button
                className="mr-3 mt-3 inline-flex min-h-11 items-center rounded-full border border-primary px-5 text-sm font-semibold text-primary disabled:opacity-60"
                disabled={isChecking || isBusy}
                onClick={handleRetrySepayCheckout}
                type="button"
              >
                Retry last checkout request
              </button>
            ) : null}
            {activePayment?.status === "PENDING" &&
            activePayment.paymentMethod === "VNPAY" ? (
              <p className="text-sm text-muted-foreground">
                A VNPay payment for this course is pending. Check that payment
                before starting another one.
              </p>
            ) : null}
            <button
              aria-controls="checkout-payment-details"
              className="mt-3 inline-flex min-h-11 items-center rounded-full border border-primary px-5 text-sm font-semibold text-primary disabled:opacity-60"
              disabled={isChecking || isBusy}
              onClick={handleRefreshPayment}
              type="button"
            >
              {busyAction === "refresh"
                ? "Checking payment..."
                : "Check payment status"}
            </button>
            <div
              aria-busy={busyAction === "refresh"}
              aria-live="polite"
              id="checkout-payment-details"
            >
              {showPaymentDetails ? (
                activePayment ? (
                  <CheckoutPaymentDetails
                    createdBy={
                      user?.id === activePayment.userId && user.fullName.trim()
                        ? user.fullName
                        : activePayment.userId
                    }
                    payment={activePayment}
                  />
                ) : (
                  <p className="mt-3 text-sm text-muted-foreground">
                    No active payment was found for this course.
                  </p>
                )
              ) : null}
            </div>
          </section>
        ) : null}

        {simulationPayment ? (
          <SimulationGateway
            busyAction={busyAction}
            courseTitle={course.title}
            onConfirm={handleSimulationConfirm}
            onFail={handleSimulationFail}
            onRetry={resetSimulation}
            qrCells={qrCells}
            result={simulationPayment}
          />
        ) : null}

        {error ? (
          <p className="mt-5 rounded-md border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
            {error}
          </p>
        ) : null}

        {(!simulationPayment || simulationPayment.status === "failed") &&
        !hasBlockingPayment ? (
          <button
            className="mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-full border border-primary bg-primary px-6 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary-focus disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            disabled={isChecking || isBusy}
            onClick={handlePrimaryAction}
            type="button"
          >
            {getPrimaryLabel({
              busyAction,
              isFree,
              method,
              hasFailedSimulation: simulationPayment?.status === "failed",
            })}
          </button>
        ) : null}

        {/* Hidden form for SePay checkout */}
        <form
          ref={formRef}
          id="sepay-checkout-form"
          style={{ display: "none" }}
        >
          <div id="sepay-fields" />
        </form>
      </div>

      <aside className="order-2 flex min-w-0 flex-col rounded-xl border border-border bg-card p-4 sm:p-6 lg:order-3 lg:col-span-5">
        <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-start gap-3 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-4">
          <div className="overflow-hidden rounded-lg">
            <CourseImage course={course} uploadedOnly />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold leading-tight [overflow-wrap:anywhere]">
              {course.title}
            </h2>
            <p className="mt-1 text-sm leading-5 break-words text-muted-foreground">
              {course.shortDescription}
            </p>
          </div>
        </div>
        <div className="mt-4 grid gap-2 border-y border-border py-3">
          <PaymentRow
            label="Duration"
            value={formatCourseDuration(course.durationInMinutes)}
          />
          <PaymentRow label="Currency" value="VND" />
          <PaymentRow
            label="Provider"
            value={
              isFree
                ? "Free enrollment"
                : method === "simulation"
                  ? "Simulation"
                  : "SePay Sandbox"
            }
          />
          <PaymentRow
            label="Method"
            value={
              isFree ? "FREE" : method === "simulation" ? "SIMULATION" : "SEPAY"
            }
          />
        </div>
        <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pt-4">
          <span className="text-sm font-semibold text-muted-foreground">
            Total
          </span>
          <CoursePrice
            className="text-2xl font-semibold text-primary sm:text-3xl"
            price={activePayment?.amount ?? course.price}
            offer={activePayment ? undefined : course.offer}
          />
        </div>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Paid enrollment is activated after the selected payment flow confirms.
        </p>
      </aside>
    </div>
  );
}

function CheckoutPaymentDetails({
  createdBy,
  payment,
}: {
  createdBy: string;
  payment: ActiveCheckoutPayment;
}) {
  return (
    <section className="mt-4 rounded-lg border border-border bg-background p-4">
      <h2 className="font-semibold">Payment details</h2>
      <dl className="mt-3 grid gap-2">
        <PaymentRow label="Status" value={formatEnumLabel(payment.status)} />
        <PaymentRow
          label="Amount"
          value={`${payment.amount.toLocaleString("vi-VN")} ${payment.currency}`}
        />
        <PaymentRow
          label="Payment method"
          value={formatPaymentMethod(payment.paymentMethod)}
        />
        <PaymentRow
          label="Created at"
          value={formatCheckoutDate(payment.createdAt)}
        />
        <PaymentRow label="Created by" value={createdBy} />
        <PaymentRow label="Payment ID" value={payment.id} />
        <PaymentRow
          label="Transaction reference"
          value={payment.txnRef ?? "N/A"}
        />
        {payment.paidAt ? (
          <PaymentRow
            label="Paid at"
            value={formatCheckoutDate(payment.paidAt)}
          />
        ) : null}
      </dl>
    </section>
  );
}

function formatCheckoutDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "N/A";
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function PendingSepayNotice({
  busy,
  isReplacing,
  onReplace,
  payment,
  showSummary,
}: {
  busy: boolean;
  isReplacing: boolean;
  onReplace: () => void;
  payment: SepayPendingPayment;
  showSummary: boolean;
}) {
  return (
    <section className="mt-6 rounded-lg border border-primary/20 bg-primary/5 p-4">
      <p className="text-sm font-semibold text-primary">
        Pending SePay payment
      </p>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Finish the payment in the SePay page you already opened. If that page is
        no longer available, cancel the pending order to create another one.
      </p>
      {showSummary ? (
        <dl className="mt-3 grid gap-2 text-sm">
          <PaymentRow label="Transaction" value={payment.txnRef ?? "N/A"} />
          <PaymentRow
            label="Amount"
            value={`${payment.amount.toLocaleString("vi-VN")} VND`}
          />
        </dl>
      ) : null}
      <button
        className="mt-4 inline-flex min-h-10 items-center justify-center rounded-md border border-danger bg-transparent px-5 text-sm font-semibold text-danger transition-colors hover:bg-danger/5 disabled:cursor-not-allowed disabled:opacity-60"
        disabled={busy}
        onClick={onReplace}
        type="button"
      >
        {isReplacing
          ? "Cancelling old order..."
          : "Cancel and create new payment"}
      </button>
    </section>
  );
}

function PaymentMethodButton({
  description,
  disabled,
  isSelected,
  label,
  onClick,
}: {
  description: string;
  disabled: boolean;
  isSelected: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={[
        "min-h-28 rounded-lg border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60",
        isSelected
          ? "border-primary bg-primary/5"
          : "border-border bg-background hover:border-primary/50",
      ].join(" ")}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <span className="block font-semibold">{label}</span>
      <span className="mt-2 block text-sm leading-6 text-muted-foreground">
        {description}
      </span>
    </button>
  );
}

function SimulationGateway({
  busyAction,
  courseTitle,
  onConfirm,
  onFail,
  onRetry,
  qrCells,
  result,
}: {
  busyAction: BusyAction;
  courseTitle: string;
  onConfirm: () => void;
  onFail: () => void;
  onRetry: () => void;
  qrCells: boolean[];
  result: SimulationPaymentResult;
}) {
  const isPending = result.status === "pending";
  const isFailed = result.status === "failed";
  const isProcessing =
    busyAction === "simulation-confirm" || busyAction === "simulation-fail";

  return (
    <section className="mt-6 rounded-lg border border-border bg-background p-4">
      <div className="flex flex-col gap-5 lg:flex-row">
        <div
          aria-label="Simulated QR payment code"
          className="grid h-44 w-44 shrink-0 grid-cols-11 grid-rows-11 gap-0.5 rounded-md border border-border bg-white p-3"
        >
          {qrCells.map((isFilled, index) => (
            <span
              className={isFilled ? "bg-foreground" : "bg-white"}
              key={`${result.payment.id}-${index}`}
            />
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-primary">
            Simulated gateway
          </p>
          <h2 className="mt-2 text-xl font-semibold leading-tight">
            {courseTitle}
          </h2>
          <dl className="mt-4 grid gap-3 text-sm">
            <PaymentRow
              label="Amount"
              value={`${result.payment.amount.toLocaleString("vi-VN")} ${result.payment.currency}`}
            />
            <PaymentRow
              label="Status"
              value={formatEnumLabel(result.payment.status)}
            />
            <PaymentRow label="Payment ID" value={result.payment.id} />
            <PaymentRow
              label="Transaction"
              value={result.payment.txnRef ?? "N/A"}
            />
          </dl>
        </div>
      </div>

      {isPending ? (
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-primary bg-primary px-6 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary-focus disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isProcessing}
            onClick={onConfirm}
            type="button"
          >
            {busyAction === "simulation-confirm"
              ? "Confirming..."
              : "I have paid"}
          </button>
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-danger bg-transparent px-6 text-base font-semibold text-danger transition-colors hover:bg-danger/5 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isProcessing}
            onClick={onFail}
            type="button"
          >
            {busyAction === "simulation-fail"
              ? "Failing..."
              : "Simulate failed payment"}
          </button>
        </div>
      ) : null}

      {isFailed ? (
        <button
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full border border-primary bg-transparent px-6 text-base font-semibold text-primary transition-colors hover:bg-primary/5"
          onClick={onRetry}
          type="button"
        >
          Reset simulation
        </button>
      ) : null}
    </section>
  );
}

function PaymentRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="max-w-[220px] break-words text-right font-semibold">
        {value}
      </span>
    </div>
  );
}

function getPrimaryLabel(input: {
  busyAction: BusyAction;
  hasFailedSimulation: boolean;
  isFree: boolean;
  method: CheckoutMethod;
}) {
  if (input.busyAction === "free") {
    return "Enrolling...";
  }

  if (input.busyAction === "simulation-create") {
    return "Creating payment...";
  }

  if (input.busyAction === "sepay") {
    return "Opening SePay...";
  }

  if (input.isFree) {
    return "Enroll for free";
  }

  if (input.method === "simulation") {
    return input.hasFailedSimulation
      ? "Start new simulation"
      : "Start simulation payment";
  }

  return "Pay with SePay Test";
}

function buildQrCells(seed: string) {
  const size = 11;
  const cells: boolean[] = [];

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      cells.push(isFinderCell(row, col, size) || hashCell(seed, row, col));
    }
  }

  return cells;
}

function isFinderCell(row: number, col: number, size: number) {
  const inTopLeft = row < 4 && col < 4;
  const inTopRight = row < 4 && col >= size - 4;
  const inBottomLeft = row >= size - 4 && col < 4;

  if (!inTopLeft && !inTopRight && !inBottomLeft) {
    return false;
  }

  const localRow = row < 4 ? row : row - (size - 4);
  const localCol = col < 4 ? col : col - (size - 4);

  return (
    localRow === 0 ||
    localRow === 3 ||
    localCol === 0 ||
    localCol === 3 ||
    (localRow === 1 && localCol === 1) ||
    (localRow === 2 && localCol === 2)
  );
}

function hashCell(seed: string, row: number, col: number) {
  let hash = 0;
  const input = `${seed}:${row}:${col}`;

  for (let index = 0; index < input.length; index += 1) {
    hash = (hash * 31 + input.charCodeAt(index)) % 9973;
  }

  return hash % 3 === 0 || hash % 7 === 0;
}
