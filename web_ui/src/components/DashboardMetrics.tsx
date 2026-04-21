import { Grid, Card, CardContent, Typography } from '@mui/material';
import { Invoice } from '../types/invoice';

export const DashboardMetrics = ({ rows }: { rows: Invoice[] }) => {
  const totalAmount = rows.reduce((s, i) => s + (i.amount || 0), 0);

  return (
    <Grid container spacing={3} sx={{ mb: 5 }}>
      <Grid item xs={12} md={3}>
        <Card sx={{ borderRadius: 4, backgroundImage: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white' }}>
          <CardContent>
            <Typography sx={{ opacity: 0.8, fontSize: '0.875rem' }}>ยอดเงินรวมทั้งหมด</Typography>
            <Typography variant="h4" sx={{ fontWeight: 800 }}>
              {totalAmount.toLocaleString()} ฿
            </Typography>
          </CardContent>
        </Card>
      </Grid>
      {/* เพิ่ม Card อื่นๆ เช่น จำนวนรายการที่ผ่านแล้ว ได้ที่นี่ */}
    </Grid>
  );
};