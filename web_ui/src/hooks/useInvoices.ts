// src/hooks/useInvoices.ts
import { useState, useCallback, useEffect } from 'react';
import { Invoice } from '../types/invoice';

export function useInvoices() {
  const [rows, setRows] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('http://127.0.0.1:8000/api/invoices');
      const data = await response.json();
      setRows(data);
    } catch (error) { console.error(error); } 
    finally { setLoading(false); }
  }, []);

  const updateInvoice = async (newRow: any) => {
    try {
      await fetch(`http://127.0.0.1:8000/api/invoices/${newRow.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRow),
      });
      return newRow;
    } catch (error) {
      alert("บันทึกไม่สำเร็จ");
      return null;
    }
  };

  useEffect(() => { fetchData(); }, [fetchData]);

  return { rows, setRows, loading, updateInvoice };
}