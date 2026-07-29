"use client";

import MasterLayout from "@/masterLayout/MasterLayout";
import IncomeExpenseLayer from "@/components/IncomeExpenseLayer";
import Breadcrumb from "@/components/Breadcrumb";
import ProtectedRoute from "@/components/routes/ProtectedRoute";

const IncomeExpensePage = () => {
  return (
    <ProtectedRoute requireTab="income-expense">
      <MasterLayout>
        <Breadcrumb title="Income & Expense" />
        <IncomeExpenseLayer />
      </MasterLayout>
    </ProtectedRoute>
  );
};

export default IncomeExpensePage;
