import { Printer, Download } from 'lucide-react';
import jsPDF from 'jspdf';
import Modal from './Modal';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function ReceiptModal({ isOpen, onClose, receiptData }) {
  if (!receiptData) return null;
  const { payment, hostel } = receiptData;
  if (!payment) return null;

  const handleDownloadPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.setTextColor(23, 36, 58);
    doc.text(hostel?.hostelName || "ONE ROOF Men's Hostel", 14, 22);
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(hostel?.address || '', 14, 28);
    doc.text(`Phone: ${hostel?.contactNumber || ''} | Email: ${hostel?.email || ''}`, 14, 34);

    doc.setDrawColor(203, 213, 225);
    doc.line(14, 39, 196, 39);

    doc.setFontSize(14);
    doc.setTextColor(23, 36, 58);
    doc.text('PAYMENT RECEIPT', 14, 49);

    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    const rows = [
      ['Receipt Number', payment.paymentCode],
      ['Payment Date', formatDate(payment.paymentDate)],
      ['Resident Name', `${payment.resident?.fullName} (${payment.resident?.residentCode})`],
      ['Room / Bed', payment.resident?.currentBed ? `Room ${payment.resident.currentBed.room?.roomNumber} / ${payment.resident.currentBed.bedNumber}` : 'N/A'],
      ['Category', payment.category.replace(/_/g, ' ')],
      ['Payment Method', payment.paymentMethod.replace(/_/g, ' ')],
      ['Transaction Ref', payment.transactionReference || 'N/A'],
      ['Invoice Ref', payment.invoice?.invoiceNumber || 'N/A'],
      ['Amount Paid', `INR ${Number(payment.amount).toLocaleString('en-IN')}`],
      ['Recorded By', payment.recordedBy?.fullName || 'Admin'],
    ];

    let y = 58;
    rows.forEach(([k, v]) => {
      doc.setFont(undefined, 'bold');
      doc.text(`${k}:`, 14, y);
      doc.setFont(undefined, 'normal');
      doc.text(String(v), 70, y);
      y += 8;
    });

    if (payment.notes) {
      doc.setFont(undefined, 'bold');
      doc.text('Notes:', 14, y + 4);
      doc.setFont(undefined, 'normal');
      doc.text(payment.notes, 70, y + 4);
    }

    doc.save(`${payment.paymentCode}.pdf`);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Payment Receipt" maxWidth="max-w-lg">
      <div className="border border-slate-200 rounded-lg p-6 bg-white" id="printable-receipt">
        <div className="border-b border-slate-200 pb-4 mb-4 flex justify-between items-start">
          <div>
            <h4 className="text-lg font-bold text-[#17243A]">
              {hostel?.hostelName || "ONE ROOF Men's Hostel"}
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">{hostel?.address}</p>
            <p className="text-xs text-slate-500">{hostel?.contactNumber}</p>
          </div>
          <div className="text-right">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Receipt
            </span>
            <p className="text-sm font-bold text-[#17243A]">{payment.paymentCode}</p>
          </div>
        </div>

        <div className="space-y-2.5 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-500">Resident:</span>
            <span className="font-medium text-slate-900">
              {payment.resident?.fullName} ({payment.resident?.residentCode})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Payment Date:</span>
            <span className="font-medium text-slate-900">{formatDate(payment.paymentDate)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Category:</span>
            <span className="font-medium text-slate-900">{payment.category.replace(/_/g, ' ')}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Payment Method:</span>
            <span className="font-medium text-slate-900">{payment.paymentMethod.replace(/_/g, ' ')}</span>
          </div>
          {payment.transactionReference && (
            <div className="flex justify-between">
              <span className="text-slate-500">Reference:</span>
              <span className="font-medium text-slate-900">{payment.transactionReference}</span>
            </div>
          )}
          {payment.invoice && (
            <div className="flex justify-between">
              <span className="text-slate-500">Invoice:</span>
              <span className="font-medium text-slate-900">{payment.invoice.invoiceNumber}</span>
            </div>
          )}
          <div className="border-t border-slate-200 pt-3 mt-3 flex justify-between items-center">
            <span className="font-semibold text-slate-700">Amount Paid</span>
            <span className="text-xl font-bold text-emerald-700">
              {formatCurrency(payment.amount)}
            </span>
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-3 mt-5 no-print">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50"
        >
          <Printer className="w-4 h-4" /> Print
        </button>
        <button
          type="button"
          onClick={handleDownloadPdf}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#17243A] text-white rounded-lg hover:bg-[#1E2F4D]"
        >
          <Download className="w-4 h-4" /> Download PDF
        </button>
      </div>
    </Modal>
  );
}
