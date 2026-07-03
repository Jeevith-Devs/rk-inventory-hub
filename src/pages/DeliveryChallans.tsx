import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '@/components/layout/PageContainer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useDeliveryChallans,
  useCreateDeliveryChallan,
  useDeleteDeliveryChallan,
} from '@/hooks/useDeliveryChallans';
import { useSales } from '@/hooks/useSales';
import { useNextDCNumber } from '@/hooks/useInvoiceSequence';
import { format } from 'date-fns';
import { Plus, Search, Loader2, FileText, Trash2 } from 'lucide-react';

export default function DeliveryChallans() {
  const { data: challans, isLoading } = useDeliveryChallans();
  const { data: sales } = useSales();
  const { data: nextDCNumber } = useNextDCNumber();
  const createDC = useCreateDeliveryChallan();
  const deleteDC = useDeleteDeliveryChallan();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [showNewDCDialog, setShowNewDCDialog] = useState(false);
  const [selectedSaleId, setSelectedSaleId] = useState('');
  const [dcDate, setDcDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [deletingDC, setDeletingDC] = useState<{
    id: string;
    dc_number: string;
  } | null>(null);

  const filteredChallans = challans?.filter(
    (dc) =>
      dc.dc_number.toLowerCase().includes(search.toLowerCase()) ||
      dc.sales?.buyers?.company_name
        ?.toLowerCase()
        .includes(search.toLowerCase()) ||
      dc.sales?.invoice_number?.toLowerCase().includes(search.toLowerCase())
  );

  const handleCreateDC = () => {
    if (!selectedSaleId || !nextDCNumber) return;

    const selectedSale = sales?.find((s) => s.id === selectedSaleId);

    createDC.mutate(
      {
        dc_number: nextDCNumber,
        sale_id: selectedSaleId,
        dc_date: dcDate,
        vehicle_no: selectedSale?.vehicle_no || null,
        transport_mode: selectedSale?.transport_mode || null,
      },
      {
        onSuccess: (data) => {
          setShowNewDCDialog(false);
          setSelectedSaleId('');
          setDcDate(format(new Date(), 'yyyy-MM-dd'));
          // Navigate to view the challan
          navigate(`/delivery-challan/${data.id}`);
        },
      }
    );
  };

  const handleDelete = () => {
    if (deletingDC) {
      deleteDC.mutate(deletingDC.id, {
        onSuccess: () => setDeletingDC(null),
      });
    }
  };

  return (
    <PageContainer
      title="Delivery Challans"
      actions={
        <Button onClick={() => setShowNewDCDialog(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Generate New DC
        </Button>
      }
    >
      {/* Search */}
      <div className="flex items-center gap-4 mb-6">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by DC number, invoice, or customer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>DC #</TableHead>
              <TableHead>DC Date</TableHead>
              <TableHead>Invoice #</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : filteredChallans?.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center py-8 text-muted-foreground"
                >
                  No delivery challans found
                </TableCell>
              </TableRow>
            ) : (
              filteredChallans?.map((dc) => (
                <TableRow key={dc.id}>
                  <TableCell className="font-mono text-sm">
                    {dc.dc_number}
                  </TableCell>
                  <TableCell>
                    {format(new Date(dc.dc_date), 'dd/MM/yyyy')}
                  </TableCell>
                  <TableCell className="font-mono text-sm">
                    {dc.sales?.invoice_number || '-'}
                  </TableCell>
                  <TableCell className="font-medium">
                    {dc.sales?.buyers?.company_name || '-'}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          navigate(`/delivery-challan/${dc.id}`)
                        }
                        title="Print Delivery Challan"
                      >
                        <FileText className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          setDeletingDC({
                            id: dc.id,
                            dc_number: dc.dc_number,
                          })
                        }
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Generate New DC Dialog */}
      <Dialog open={showNewDCDialog} onOpenChange={setShowNewDCDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Generate New Delivery Challan</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* DC Number Preview */}
            <div>
              <label className="text-sm font-medium text-muted-foreground">
                DC Number
              </label>
              <p className="text-lg font-mono font-bold mt-1">
                {nextDCNumber || 'Loading...'}
              </p>
            </div>

            {/* DC Date */}
            <div>
              <label className="text-sm font-medium">DC Date</label>
              <Input
                type="date"
                value={dcDate}
                onChange={(e) => setDcDate(e.target.value)}
                className="mt-1"
              />
            </div>

            {/* Select Sale */}
            <div>
              <label className="text-sm font-medium">Select Sale Invoice *</label>
              <Select
                value={selectedSaleId}
                onValueChange={setSelectedSaleId}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select a sale invoice..." />
                </SelectTrigger>
                <SelectContent>
                  {sales?.map((sale) => (
                    <SelectItem key={sale.id} value={sale.id}>
                      <span className="font-mono">{sale.invoice_number}</span>
                      <span className="text-muted-foreground ml-2">
                        — {sale.buyers?.company_name || 'Unknown'}
                      </span>
                      <span className="text-muted-foreground ml-2">
                        ({format(new Date(sale.sale_date), 'dd/MM/yyyy')})
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-4">
              <Button
                variant="outline"
                onClick={() => {
                  setShowNewDCDialog(false);
                  setSelectedSaleId('');
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={handleCreateDC}
                disabled={
                  !selectedSaleId || !nextDCNumber || createDC.isPending
                }
              >
                {createDC.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Generate DC
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog
        open={!!deletingDC}
        onOpenChange={() => setDeletingDC(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Delivery Challan</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete DC "{deletingDC?.dc_number}"?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleteDC.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteDC.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
}
