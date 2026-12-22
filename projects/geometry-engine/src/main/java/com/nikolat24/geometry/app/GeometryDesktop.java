package com.nikolat24.geometry.app;

import static com.nikolat24.geometry.app.LabStyle.*;
import static java.awt.BorderLayout.*;
import static javax.swing.BorderFactory.createEmptyBorder;

import com.nikolat24.geometry.model.Point2D;
import com.nikolat24.geometry.model.Polygon;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.FlowLayout;
import java.awt.GraphicsEnvironment;
import java.awt.GridLayout;
import java.awt.Rectangle;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.Locale;
import javax.swing.*;

final class GeometryDesktop extends JPanel {
  private final HullModel model = new HullModel();
  private final DecimalFormat areaFormat =
      new DecimalFormat("0.00#", DecimalFormatSymbols.getInstance(Locale.ROOT));
  private final JLabel area = label("", 42, MINT, true);
  private final JLabel points = value(),
      vertices = value(),
      perimeter = value(),
      centroid = value();
  private final JLabel status = label("", 14, MUTED, false);
  private final JLabel location = label("", 14, INK, true);
  private final HullCanvas canvas = new HullCanvas(model, this::addPoint, this::showLocation);
  private final JTextField x = field("x"), y = field("y");
  private final JButton add = button("Add point", true);
  private final JButton last = button("Remove last", false);
  private final JButton clear = button("Remove all points", false);
  private final JButton reset = button("Reset points", false);

  private final JPanel inspector = inspector();
  private boolean compact;

  static void open() {
    JFrame frame = new JFrame("Geometry Lab");
    GeometryDesktop desktop = new GeometryDesktop();
    frame.setDefaultCloseOperation(WindowConstants.DISPOSE_ON_CLOSE);
    frame.setIconImage(icon(64));
    Rectangle screen = GraphicsEnvironment.getLocalGraphicsEnvironment().getMaximumWindowBounds();
    frame.setContentPane(desktop);
    frame.getRootPane().setDefaultButton(desktop.add);
    frame.pack();
    int chromeWidth = frame.getWidth() - desktop.getWidth();
    int chromeHeight = frame.getHeight() - desktop.getHeight();
    int minWidth = 720 + chromeWidth;
    int minHeight = 560 + chromeHeight;
    if (screen.width < minWidth || screen.height < minHeight) {
      // Very small desktops and high display scaling must still expose every control.
      frame.setContentPane(new JScrollPane(desktop));
    }
    frame.setMinimumSize(
        new Dimension(Math.min(minWidth, screen.width), Math.min(minHeight, screen.height)));
    frame.setSize(
        Math.min(frame.getWidth(), screen.width), Math.min(frame.getHeight(), screen.height));
    frame.setLocationRelativeTo(null);
    frame.setVisible(true);
  }

  GeometryDesktop() {
    super(new BorderLayout(0, 18));
    setBackground(BACKGROUND);
    setBorder(createEmptyBorder(20, 24, 18, 24));
    setPreferredSize(new Dimension(954, 684));
    add(header(), NORTH);
    JPanel body = row(new BorderLayout(18, 0));
    JPanel plot = card(new BorderLayout());
    plot.add(canvas, CENTER);
    JPanel legend = row(new FlowLayout(FlowLayout.CENTER, 24, 0));
    legend.setBorder(createEmptyBorder(0, 0, 18, 0));
    legend.add(key("Hull vertex", true));
    legend.add(key("Other point", false));
    plot.add(legend, SOUTH);
    body.add(plot, CENTER);
    body.add(inspector, EAST);
    add(body, CENTER);
    JPanel footer = row(new BorderLayout(12, 0));
    footer.add(status, CENTER);
    footer.add(location, EAST);
    add(footer, SOUTH);

    reset.addActionListener(
        e -> {
          model.reset();
          x.setText("9");
          y.setText("9");
          refresh("Example restored. Click the grid or enter coordinates.");
        });
    last.addActionListener(
        e -> {
          model.removeLast();
          refresh("Last point removed.");
        });
    clear.addActionListener(
        e -> {
          model.clear();
          refresh("");
        });
    add.addActionListener(e -> submit());
    x.addActionListener(e -> submit());
    y.addActionListener(e -> submit());
    refresh("Click the grid to add a point, or enter its coordinates.");
  }

  @Override
  public void doLayout() {
    boolean small = getHeight() < 660;
    if (small != compact) {
      compact = small;
      ((BorderLayout) getLayout()).setVgap(small ? 8 : 18);
      setBorder(small ? createEmptyBorder(10, 18, 10, 18) : createEmptyBorder(20, 24, 18, 24));
      ((BorderLayout) inspector.getLayout()).setVgap(small ? 8 : 18);
      inspector.setBorder(
          small ? createEmptyBorder(10, 22, 12, 22) : createEmptyBorder(22, 22, 22, 22));
      area.setFont(font(small ? 34 : 42, true));
    }
    super.doLayout();
  }

  private JPanel header() {
    JPanel header = row(new BorderLayout());
    JLabel title = label("Geometry Lab", 24, INK, true);
    title.setIcon(new ImageIcon(icon(36)));
    title.setIconTextGap(12);
    header.add(title, WEST);
    JLabel subject = label("Convex hull", 16, MUTED, false);
    subject.setBorder(
        BorderFactory.createCompoundBorder(
            createEmptyBorder(9, 18, 9, 0),
            BorderFactory.createCompoundBorder(
                BorderFactory.createMatteBorder(0, 1, 0, 0, RULE),
                createEmptyBorder(0, 18, 0, 0))));
    header.add(subject, CENTER);
    reset.setToolTipText("Restore the eight example points");
    header.add(reset, EAST);
    return header;
  }

  private static JLabel key(String name, boolean vertex) {
    JLabel key = label(name, 13, MUTED, false);
    key.setIcon(
        new Icon() {
          public int getIconWidth() {
            return 18;
          }

          public int getIconHeight() {
            return 18;
          }

          public void paintIcon(java.awt.Component c, java.awt.Graphics graphics, int x, int y) {
            var g = drawing(graphics);
            HullCanvas.marker(g, x + 9, y + 9, vertex);
            g.dispose();
          }
        });
    return key;
  }

  private static JLabel value() {
    return label("", 15, INK, true);
  }

  private JPanel measurement(String name, JLabel value) {
    JPanel line = row(new BorderLayout());
    line.add(label(name, 14, MUTED, false), WEST);
    line.add(value, EAST);
    value.getAccessibleContext().setAccessibleName(name);
    value.setName(name);
    return line;
  }

  private JPanel inspector() {
    JPanel panel = card(new BorderLayout(0, 18));
    panel.setBorder(createEmptyBorder(22, 22, 22, 22));
    panel.setPreferredSize(new Dimension(334, 0));
    JPanel summary = row(new BorderLayout(0, 4));
    summary.add(label("Hull area", 16, INK, true), NORTH);
    JPanel headline = row(new FlowLayout(FlowLayout.LEADING, 0, 0));
    ((FlowLayout) headline.getLayout()).setAlignOnBaseline(true);
    area.getAccessibleContext().setAccessibleName("Hull area");
    area.setName("Hull area");
    headline.add(area);
    headline.add(label("  units²", 16, MUTED, false));
    summary.add(headline, CENTER);
    panel.add(summary, NORTH);

    JPanel stats = row(new GridLayout(4, 1));
    stats.setBorder(
        BorderFactory.createCompoundBorder(
            BorderFactory.createMatteBorder(1, 0, 1, 0, RULE), createEmptyBorder(8, 0, 8, 0)));
    stats.add(measurement("Points", points));
    stats.add(measurement("Hull vertices", vertices));
    stats.add(measurement("Perimeter", perimeter));
    stats.add(measurement("Centroid", centroid));
    panel.add(stats, CENTER);

    JPanel editor = row(new BorderLayout(0, 12));
    JPanel title = row(new BorderLayout());
    title.add(label("Coordinates", 15, INK, true), WEST);
    title.add(label("0 – 10  /  step 0.1", 12, MUTED, false), EAST);
    editor.add(title, NORTH);
    JPanel inputs = row(new GridLayout(1, 2, 10, 0));
    inputs.add(x);
    inputs.add(y);
    JPanel controls = row(new GridLayout(3, 1, 0, 10));
    controls.add(inputs);
    controls.add(add);
    JPanel removal = row(new BorderLayout(8, 0));
    removal.add(last, WEST);
    removal.add(clear, CENTER);
    controls.add(removal);
    editor.add(controls, CENTER);
    panel.add(editor, SOUTH);
    return panel;
  }

  private void submit() {
    JTextField current = x;
    try {
      double px = HullModel.coordinate(x.getText());
      current = y;
      double py = HullModel.coordinate(y.getText());
      addPoint(new Point2D(px, py));
    } catch (IllegalArgumentException error) {
      message((current == x ? "X" : "Y") + " coordinate. " + error.getMessage(), AMBER);
      current.requestFocusInWindow();
      current.selectAll();
    }
  }

  private void addPoint(Point2D point) {
    double previous = model.area();
    switch (model.add(point)) {
      case FULL -> message("100-point limit. Remove a point to continue.", AMBER);
      case DUPLICATE -> message("That point is already on the grid.", AMBER);
      case ADDED -> {
        String result =
            model.area() > previous
                ? "Area increased by "
                    + areaFormat.format(model.area() - previous)
                    + " square units."
                : "The boundary and area are unchanged.";
        refresh("Point " + point + " added. " + result);
      }
    }
  }

  private void showLocation(Point2D point) {
    location.setText(point == null ? "" : "x  " + point.x() + "     y  " + point.y());
  }

  private void message(String text, Color color) {
    status.setForeground(color);
    status.setText(text);
  }

  private void refresh(String note) {
    int count = model.points().size();
    int corners = model.boundary().size();
    area.setText(areaFormat.format(model.area()));
    points.setText(Integer.toString(count));
    vertices.setText(Integer.toString(corners));
    perimeter.setText(
        model.polygon().map(p -> String.format(Locale.ROOT, "%.2f", p.perimeter())).orElse("—"));
    centroid.setText(
        model
            .polygon()
            .map(Polygon::centroid)
            .map(p -> String.format(Locale.ROOT, "(%.2f, %.2f)", p.x(), p.y()))
            .orElse("—"));
    last.setEnabled(count > 0);
    clear.setEnabled(count > 0);
    if (count == 0) note = "Grid empty. Add three non-collinear points to form a triangle.";
    else if (count == 1) note = "Add two more points to form a triangle.";
    else if (corners == 2) note = "Add a point off the line to form a polygon.";
    message(note, MUTED);
    canvas
        .getAccessibleContext()
        .setAccessibleDescription(
            count
                + (count == 1 ? " point, " : " points, ")
                + corners
                + (corners == 1 ? " hull vertex" : " hull vertices")
                + ", area "
                + area.getText());
    canvas.repaint();
  }
}
