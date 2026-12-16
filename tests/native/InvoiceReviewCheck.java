import java.awt.*;
import java.awt.event.KeyEvent;
import java.awt.image.BufferedImage;
import java.io.File;
import javax.imageio.ImageIO;
import javax.swing.*;

/** Compile alongside the downloadable source. An optional output path also regenerates its preview. */
public class InvoiceReviewCheck {
    private static void require(boolean valid) {
        if (!valid) throw new AssertionError("Invoice review check failed");
    }

    private static void layout(Container root) {
        root.doLayout();
        for (Component component : root.getComponents())
            if (component instanceof Container child) layout(child);
    }

    public static void main(String[] args) throws Exception {
        SwingUtilities.invokeAndWait(() -> {
            InvoiceReview ui = new InvoiceReview();
            require(ui.table.getRowCount() == 4 && !ui.table.isCellEditable(0, 1));
            require(ui.summary.getText().contains("€49.00 above order"));
            require(ui.totals.getText().contains("€343.00"));
            require(ui.differences.getMnemonic() == KeyEvent.VK_D);
            ui.differences.doClick(0);
            require(ui.table.getRowCount() == 1 && ui.table.getValueAt(0, 0).equals("Quantity"));
            ui.samples.setSelectedIndex(1);
            require(ui.table.getRowCount() == 0 && ui.summary.getText().contains("four fields match"));
            ui.samples.setSelectedIndex(2);
            require(ui.table.getRowCount() == 2 && ui.summary.getText().contains("Equal line totals"));
            require(ui.table.getValueAt(1, 0).equals("Unit price"));
            ui.differences.doClick(0);
            require(ui.table.getRowCount() == 4);
            ui.samples.setSelectedIndex(0);
            if (args.length == 0) return;

            ui.setSize(700, 360);
            // addNotify lets JTable install its native header in the scroll pane.
            ui.addNotify();
            try {
                layout(ui);
                BufferedImage image = new BufferedImage(ui.getWidth(), ui.getHeight(), BufferedImage.TYPE_INT_RGB);
                Graphics2D graphics = image.createGraphics();
                graphics.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
                ui.printAll(graphics);
                graphics.dispose();
                ImageIO.write(image, "png", new File(args[0]));
            } catch (java.io.IOException error) {
                throw new IllegalStateException(error);
            } finally {
                ui.removeNotify();
            }
        });
        System.out.println("Swing invoice review: three fixtures and the differences filter passed.");
    }
}
