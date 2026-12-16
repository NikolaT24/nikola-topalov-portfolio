// Java 17+ · Run from this directory with: java InvoiceReview.java
import java.awt.*;
import java.awt.event.KeyEvent;
import java.math.BigDecimal;
import java.util.List;
import java.util.function.Function;
import javax.swing.*;
import javax.swing.border.EmptyBorder;
import javax.swing.table.*;

/** Read-only, offline companion to the procurement workbench, using its fictional samples. */
public final class InvoiceReview extends JPanel {
    record Line(String sku, int quantity, int unitCents, String currency) {
        long total() { return (long) quantity * unitCents; }
    }

    record Sample(String name, Line invoice) {
        @Override public String toString() { return name; }
    }

    record Field(String label, String order, String invoice, boolean differs) {
        static <T> Field of(String label, T expected, T actual, Function<T, String> display) {
            return new Field(label, display.apply(expected), display.apply(actual), !expected.equals(actual));
        }
    }

    static final Line ORDER = new Line("OPT-30", 12, 2450, "EUR");
    static final Sample[] SAMPLES = {
        new Sample("Supplier invoice", new Line("OPT-30", 14, 2450, "EUR")),
        new Sample("Matching invoice", ORDER),
        new Sample("Offsetting differences", new Line("OPT-30", 24, 1225, "EUR"))
    };
    static final Color PAPER = Color.WHITE, INK = new Color(0x182b39),
        MUTED = new Color(0x465b68), ACCENT = new Color(0x154e65),
        RULE = new Color(0xd0dce1), NOTE = new Color(0xe4f0f3);

    static String euros(long cents) {
        return "€" + BigDecimal.valueOf(cents, 2).toPlainString();
    }

    static List<Field> compare(Line invoice) {
        return List.of(
            Field.of("Item", ORDER.sku(), invoice.sku(), Object::toString),
            Field.of("Quantity", ORDER.quantity(), invoice.quantity(), Object::toString),
            Field.of("Unit price", ORDER.unitCents(), invoice.unitCents(), cents -> euros(cents)),
            Field.of("Currency", ORDER.currency(), invoice.currency(), Object::toString)
        );
    }

    static final class Fields extends AbstractTableModel {
        private List<Field> rows = List.of();
        private static final String[] HEADERS = {"Field", "Purchase order", "Invoice", "Review"};
        void update(Line invoice) {
            rows = compare(invoice);
            fireTableDataChanged();
        }
        @Override public int getRowCount() { return rows.size(); }
        @Override public int getColumnCount() { return HEADERS.length; }
        @Override public String getColumnName(int col) { return HEADERS[col]; }
        @Override public Object getValueAt(int row, int col) {
            Field field = rows.get(row);
            return switch (col) {
                case 0 -> field.label(); case 1 -> field.order(); case 2 -> field.invoice();
                case 3 -> field.differs() ? "Different" : "Match";
                default -> throw new IndexOutOfBoundsException(col);
            };
        }
    }

    final Fields fields = new Fields();
    final JTable table = new JTable(fields);
    final TableRowSorter<Fields> sorter = new TableRowSorter<>(fields);
    final JComboBox<Sample> samples = new JComboBox<>(SAMPLES);
    final JCheckBox differences = new JCheckBox("Differences only");
    final JLabel summary = new JLabel();
    final JLabel totals = new JLabel();

    InvoiceReview() {
        super(new BorderLayout(0, 12));
        setBackground(PAPER);
        setBorder(new EmptyBorder(18, 22, 16, 22));
        JPanel header = band(new BorderLayout(8, 0));
        JLabel title = new JLabel("Invoice review");
        title.setFont(title.getFont().deriveFont(Font.BOLD, 24f));
        title.setForeground(INK);
        header.add(title, BorderLayout.WEST);
        JLabel id = new JLabel("PO-1042");
        id.setFont(new Font(Font.MONOSPACED, Font.PLAIN, 14));
        id.setForeground(MUTED);
        header.add(id, BorderLayout.EAST);

        JPanel toolbar = band(new BorderLayout(8, 0));
        JPanel choice = band(new FlowLayout(FlowLayout.LEADING, 0, 0));
        JLabel caption = new JLabel("Sample   ");
        caption.setDisplayedMnemonic(KeyEvent.VK_S);
        caption.setLabelFor(samples);
        samples.getAccessibleContext().setAccessibleName("Invoice sample");
        choice.add(caption);
        choice.add(samples);
        toolbar.add(choice, BorderLayout.WEST);
        differences.setMnemonic(KeyEvent.VK_D);
        differences.setOpaque(false);
        toolbar.add(differences, BorderLayout.EAST);
        JPanel top = band(new BorderLayout(0, 10));
        top.add(header, BorderLayout.NORTH);
        top.add(toolbar, BorderLayout.SOUTH);
        add(top, BorderLayout.NORTH);

        table.setRowHeight(26);
        table.setFont(table.getFont().deriveFont(14f));
        table.setForeground(INK);
        table.setGridColor(RULE);
        table.setShowVerticalLines(false);
        table.setFillsViewportHeight(true);
        table.setRowSorter(sorter);
        table.setSelectionMode(ListSelectionModel.SINGLE_SELECTION);
        table.getAccessibleContext().setAccessibleName("Purchase order and invoice comparison");
        table.getTableHeader().setReorderingAllowed(false);
        table.getTableHeader().setPreferredSize(new Dimension(0, 25));
        DefaultTableCellRenderer heading = new DefaultTableCellRenderer();
        heading.setBackground(new Color(0xebf0f2));
        heading.setForeground(MUTED);
        heading.setBorder(new EmptyBorder(2, 8, 2, 6));
        table.getTableHeader().setDefaultRenderer(heading);
        table.setDefaultRenderer(Object.class, new DefaultTableCellRenderer() {
            @Override public Component getTableCellRendererComponent(JTable view, Object value,
                    boolean selected, boolean focused, int row, int col) {
                super.getTableCellRendererComponent(view, value, selected, focused, row, col);
                if (!focused) setBorder(new EmptyBorder(2, 8, 2, 6));
                if (!selected) {
                    boolean changed = fields.rows.get(view.convertRowIndexToModel(row)).differs();
                    setBackground(changed ? new Color(0xfff3dc) : PAPER);
                    setForeground(INK);
                }
                return this;
            }
        });
        JScrollPane scroll = new JScrollPane(table);
        scroll.setBorder(BorderFactory.createLineBorder(RULE));
        scroll.getViewport().setBackground(PAPER);
        add(scroll, BorderLayout.CENTER);

        JPanel footer = new JPanel(new GridLayout(2, 1, 0, 2));
        footer.setBackground(NOTE);
        footer.setBorder(new EmptyBorder(7, 10, 7, 10));
        summary.setFont(summary.getFont().deriveFont(Font.BOLD, 15f));
        summary.setForeground(ACCENT);
        totals.setForeground(MUTED);
        footer.add(summary);
        footer.add(totals);
        add(footer, BorderLayout.SOUTH);
        samples.addActionListener(event -> refresh());
        differences.addActionListener(event -> filter());
        refresh();
    }

    private static JPanel band(LayoutManager layout) {
        JPanel panel = new JPanel(layout);
        panel.setOpaque(false);
        return panel;
    }

    private void refresh() {
        Line invoice = samples.getItemAt(samples.getSelectedIndex()).invoice();
        fields.update(invoice);
        long count = fields.rows.stream().filter(Field::differs).count();
        long delta = invoice.total() - ORDER.total();
        String amount = delta == 0 ? "Equal line totals" :
            euros(Math.abs(delta)) + (delta > 0 ? " above order" : " below order");
        summary.setText(switch ((int) count) {
            case 0 -> "All four fields match";
            case 1 -> "1 field differs   ·   " + amount;
            default -> count + " fields differ   ·   " + amount;
        });
        totals.setText("Order " + euros(ORDER.total()) + "     /     Invoice " + euros(invoice.total()));
        filter();
    }

    private void filter() {
        sorter.setRowFilter(differences.isSelected() ? new RowFilter<Fields, Integer>() {
            @Override public boolean include(Entry<? extends Fields, ? extends Integer> row) {
                return fields.rows.get(row.getIdentifier()).differs();
            }
        } : null);
    }

    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> {
            JFrame frame = new JFrame("Invoice review");
            frame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
            frame.setContentPane(new InvoiceReview());
            frame.setMinimumSize(new Dimension(500, 350));
            frame.setSize(680, 380);
            frame.setLocationByPlatform(true);
            frame.setVisible(true);
        });
    }
}
