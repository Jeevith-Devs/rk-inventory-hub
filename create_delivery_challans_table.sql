-- Create the delivery_challans table
CREATE TABLE IF NOT EXISTS public.delivery_challans (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    dc_number TEXT NOT NULL UNIQUE,
    sale_id UUID NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
    dc_date DATE NOT NULL DEFAULT CURRENT_DATE,
    vehicle_no TEXT,
    transport_mode TEXT,
    notes TEXT,
    created_by UUID,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.delivery_challans ENABLE ROW LEVEL SECURITY;

-- Create RLS policies (same pattern as other tables)
CREATE POLICY "Allow authenticated read access" ON public.delivery_challans
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow authenticated insert access" ON public.delivery_challans
    FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Allow authenticated update access" ON public.delivery_challans
    FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow authenticated delete access" ON public.delivery_challans
    FOR DELETE TO authenticated USING (true);

-- Also allow anonymous access if needed (matching your existing pattern from enable_public_access.sql)
CREATE POLICY "Allow anon read access" ON public.delivery_challans
    FOR SELECT TO anon USING (true);

CREATE POLICY "Allow anon insert access" ON public.delivery_challans
    FOR INSERT TO anon WITH CHECK (true);

CREATE POLICY "Allow anon update access" ON public.delivery_challans
    FOR UPDATE TO anon USING (true) WITH CHECK (true);

CREATE POLICY "Allow anon delete access" ON public.delivery_challans
    FOR DELETE TO anon USING (true);

-- Create index for faster lookups
CREATE INDEX idx_delivery_challans_sale_id ON public.delivery_challans(sale_id);
CREATE INDEX idx_delivery_challans_dc_number ON public.delivery_challans(dc_number);
