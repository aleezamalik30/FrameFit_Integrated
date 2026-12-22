public class GlassesTable {
    public static void main(String[] args) {
        String[][] rows = {
            {"Code", "Name", "Price (Rs)", "3D shape", "Weight", "Lens/Bridge/Temple mm", "Colours", "Speciality"},
            {"FF-01", "J. NOOR TITANIUM", "24900", "Rectangle", "12g", "51/20/145", "Silver, Black, Brown", "Titanium, flexible temples, soft nose pads"},
            {"FF-02", "OUTFITTERS MONO", "18900", "Wayfarer", "26g", "52/21/146", "Black, Brown, Navy", "Polished acetate, reinforced temples"},
            {"FF-03", "DINERS STRUCTURE", "22500", "Browline", "16g", "50/19/144", "Chrome, Black, Silver", "Stainless steel, bevelled rims"},
            {"FF-04", "LUMEN GOLD WIRE", "20500", "Round", "13g", "49/20/145", "Gold, Silver, Black", "Fine metal wire, polished bridge"},
            {"FF-05", "J. AZURE SHIELD", "16900", "Aviator", "19g", "54/18/147", "Ice Blue, Black, Silver", "Sunglasses, light alloy front"},
            {"FF-06", "AERO MATTE", "14900", "Rectangle", "11g", "51/19/144", "Matte Navy, Black, Silver", "Lightest frame, matte composite"}
        };
        int[] w = new int[rows[0].length];
        for (String[] r : rows)
            for (int i = 0; i < r.length; i++) w[i] = Math.max(w[i], r[i].length());
        StringBuilder line = new StringBuilder("+");
        for (int n : w) line.append("-".repeat(n + 2)).append('+');
        System.out.println(line);
        for (int k = 0; k < rows.length; k++) {
            StringBuilder s = new StringBuilder("|");
            for (int i = 0; i < w.length; i++) s.append(String.format(" %-" + w[i] + "s |", rows[k][i]));
            System.out.println(s);
            if (k == 0 || k == rows.length - 1) System.out.println(line);
        }
    }
}
