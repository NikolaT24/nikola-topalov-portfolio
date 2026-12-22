package com.nikolat24.geometry.app;

import static com.nikolat24.geometry.app.DesktopSmoke.*;
import static org.junit.jupiter.api.Assertions.*;

import java.awt.Component;
import java.awt.Container;
import java.awt.Dimension;
import java.awt.event.MouseEvent;
import java.awt.image.BufferedImage;
import javax.swing.*;
import org.junit.jupiter.api.Test;

class GeometryDesktopTest {
  private GeometryDesktop desktop;

  private void layout(Container root) {
    root.doLayout();
    for (Component child : root.getComponents()) if (child instanceof Container c) layout(c);
  }

  private void onDesktop(Runnable test) throws Exception {
    SwingUtilities.invokeAndWait(
        () -> {
          desktop = new GeometryDesktop();
          desktop.setSize(desktop.getPreferredSize());
          layout(desktop);
          test.run();
        });
  }

  private String value(String key) {
    return components(desktop)
        .filter(c -> key.equals(c.getName()))
        .map(JLabel.class::cast)
        .findFirst()
        .orElseThrow()
        .getText();
  }

  private JButton button(String name) {
    return find(desktop, JButton.class, name);
  }

  private void enter(String x, String y) {
    find(desktop, JTextField.class, "x coordinate").setText(x);
    JTextField field = find(desktop, JTextField.class, "y coordinate");
    field.setText(y);
    field.postActionEvent();
  }

  @Test
  void addingAndRemovingAnExteriorPointUpdatesAllMeasurements() throws Exception {
    onDesktop(
        () -> {
          assertEquals("45.00", value("Hull area"));
          assertEquals("(5.00, 4.58)", value("Centroid"));
          button("Add point").doClick(0);
          assertEquals("52.50", value("Hull area"));
          assertEquals("6", value("Hull vertices"));
          assertEquals("27.95", value("Perimeter"));
          button("Remove last").doClick(0);
          assertEquals("25.66", value("Perimeter"));
          assertEquals("45.00", value("Hull area"));
        });
  }

  @Test
  void clearDisablesRemovalAndResetRestoresTheExample() throws Exception {
    onDesktop(
        () -> {
          button("Remove all points").doClick(0);
          assertEquals("0", value("Points"));
          assertEquals("0.00", value("Hull area"));
          assertEquals("—", value("Centroid"));
          assertEquals("—", value("Perimeter"));
          assertFalse(button("Remove all points").isEnabled());
          assertFalse(button("Remove last").isEnabled());
          enter("0", "0");
          assertTrue(button("Remove last").isEnabled());
          assertTrue(button("Remove all points").isEnabled());
          enter("0.1", "0");
          enter("0", "0,1");
          assertEquals("0.005", value("Hull area"));
          button("Reset points").doClick(0);
          assertEquals("8", value("Points"));
          assertEquals("45.00", value("Hull area"));
          assertEquals("9", find(desktop, JTextField.class, "y coordinate").getText());
        });
  }

  @Test
  void invalidTextAndDuplicatesDoNotChangeTheLastGoodResult() throws Exception {
    onDesktop(
        () -> {
          enter("9", "not a number");
          enter("10.2", "1");
          enter("", "1");
          enter("1", "2");
          assertEquals("8", value("Points"));
          assertEquals("45.00", value("Hull area"));
          enter("9", "9");
          assertEquals("52.50", value("Hull area"));
        });
  }

  @Test
  void clicksOnTheGridAndItsMarginsAreHandledAfterResize() throws Exception {
    onDesktop(
        () -> {
          desktop.setSize(720, 560);
          layout(desktop);
          HullCanvas plot = find(desktop, HullCanvas.class, "Convex hull plot");
          var grid = plot.grid();
          for (int button : new int[] {MouseEvent.BUTTON3, MouseEvent.BUTTON1}) {
            for (int x : new int[] {grid.left() - 1, grid.x(9)}) {
              plot.dispatchEvent(
                  new MouseEvent(
                      plot, MouseEvent.MOUSE_CLICKED, 0, 0, x, grid.y(9), 1, false, button));
              assertEquals(
                  button == MouseEvent.BUTTON1 && x == grid.x(9) ? "9" : "8", value("Points"));
            }
          }
          assertEquals("52.50", value("Hull area"));
        });
  }

  @Test
  void labelsAndButtonsFitAtTheMinimumSizeAndAcrossTheLayoutChange() throws Exception {
    onDesktop(
        () -> {
          for (Dimension size :
              new Dimension[] {
                new Dimension(720, 560),
                new Dimension(950, 659),
                new Dimension(950, 660),
                new Dimension(1280, 800)
              }) {
            desktop.setSize(size);
            layout(desktop);
            components(desktop)
                .filter(c -> c instanceof JLabel || c instanceof JButton)
                .forEach(
                    c -> {
                      var preferred = c.getPreferredSize();
                      assertTrue(
                          c.getHeight() >= preferred.height && c.getWidth() >= preferred.width,
                          () ->
                              size
                                  + " clips "
                                  + c.getAccessibleContext().getAccessibleName()
                                  + ": "
                                  + c.getSize()
                                  + " < "
                                  + preferred);
                    });
            BufferedImage image =
                new BufferedImage(size.width, size.height, BufferedImage.TYPE_INT_RGB);
            var graphics = image.createGraphics();
            try {
              desktop.printAll(graphics);
            } finally {
              graphics.dispose();
            }
            HullCanvas plot = find(desktop, HullCanvas.class, "Convex hull plot");
            var pixel =
                SwingUtilities.convertPoint(plot, plot.grid().x(4), plot.grid().y(5), desktop);
            assertEquals(LabStyle.AMBER.getRGB(), image.getRGB(pixel.x, pixel.y));
          }
        });
  }
}
