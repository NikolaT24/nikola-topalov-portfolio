package com.nikolat24.geometry.app;

import static com.nikolat24.geometry.app.LabStyle.*;

import com.nikolat24.geometry.model.Point2D;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Cursor;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.Point;
import java.awt.event.MouseAdapter;
import java.awt.event.MouseEvent;
import java.awt.geom.Ellipse2D;
import java.awt.geom.Path2D;
import java.util.List;
import java.util.function.Consumer;
import javax.swing.JPanel;
import javax.swing.SwingUtilities;

final class HullCanvas extends JPanel {
  private final HullModel model;
  private Point2D cursor;

  HullCanvas(HullModel model, Consumer<Point2D> add, Consumer<Point2D> hover) {
    this.model = model;
    setOpaque(false);
    getAccessibleContext().setAccessibleName("Convex hull plot");
    MouseAdapter pointer =
        new MouseAdapter() {
          @Override
          public void mouseClicked(MouseEvent e) {
            if (!SwingUtilities.isLeftMouseButton(e) || e.isPopupTrigger()) return;
            Point2D point = grid().position(e.getPoint());
            if (point != null) add.accept(point);
          }

          @Override
          public void mouseMoved(MouseEvent e) {
            preview(grid().position(e.getPoint()));
          }

          @Override
          public void mouseExited(MouseEvent e) {
            preview(null);
          }

          private void preview(Point2D point) {
            cursor = point;
            setCursor(
                Cursor.getPredefinedCursor(
                    point == null ? Cursor.DEFAULT_CURSOR : Cursor.CROSSHAIR_CURSOR));
            hover.accept(point);
            repaint();
          }
        };
    addMouseListener(pointer);
    addMouseMotionListener(pointer);
  }

  // Keep the units square. Hit testing and drawing use the same integer grid on every resize.
  record Grid(int left, int bottom, int step) {
    int x(double n) {
      return left + (int) Math.round(n * step);
    }

    int y(double n) {
      return bottom - (int) Math.round(n * step);
    }

    Point2D position(Point mouse) {
      if (mouse.x < left
          || mouse.x > x(HullModel.MAX)
          || mouse.y < y(HullModel.MAX)
          || mouse.y > bottom) return null;
      return new Point2D(
          Math.round((mouse.x - left) * 10.0 / step) / 10.0,
          Math.round((bottom - mouse.y) * 10.0 / step) / 10.0);
    }
  }

  Grid grid() {
    int step = Math.max(1, Math.min(getWidth() - 76, getHeight() - 68) / HullModel.MAX);
    int size = step * HullModel.MAX;
    return new Grid((getWidth() - size) / 2 + 5, (getHeight() + size) / 2 - 4, step);
  }

  @Override
  protected void paintComponent(Graphics graphics) {
    super.paintComponent(graphics);
    Graphics2D g = drawing(graphics);
    try {
      Grid grid = grid();
      drawGrid(g, grid);
      List<Point2D> hull = model.boundary();
      if (hull.size() >= 2) {
        Path2D outline = new Path2D.Double();
        for (int i = 0; i < hull.size(); i++) {
          Point2D point = hull.get(i);
          int x = grid.x(point.x()), y = grid.y(point.y());
          if (i == 0) outline.moveTo(x, y);
          else outline.lineTo(x, y);
        }
        if (hull.size() >= 3) {
          outline.closePath();
          g.setColor(new Color(79, 222, 193, 35));
          g.fill(outline);
        }
        g.setColor(MINT);
        g.setStroke(new BasicStroke(2.5f, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
        g.draw(outline);
      }
      if (cursor != null) {
        int x = grid.x(cursor.x()), y = grid.y(cursor.y());
        g.setColor(new Color(179, 202, 223, 135));
        g.setStroke(
            new BasicStroke(
                1, BasicStroke.CAP_BUTT, BasicStroke.JOIN_MITER, 1, new float[] {4, 4}, 0));
        g.drawLine(grid.left(), y, x, y);
        g.drawLine(x, grid.bottom(), x, y);
        g.setStroke(new BasicStroke(1.5f));
        g.drawOval(x - 10, y - 10, 20, 20);
      }
      for (Point2D p : model.points()) {
        marker(g, grid.x(p.x()), grid.y(p.y()), hull.contains(p));
      }
    } finally {
      g.dispose();
    }
  }

  private void drawGrid(Graphics2D g, Grid grid) {
    int max = HullModel.MAX;
    g.setFont(font(12, false));
    for (int n = 0; n <= max; n++) {
      int x = grid.x(n), y = grid.y(n);
      String label = Integer.toString(n);
      int width = g.getFontMetrics().stringWidth(label);
      g.setColor(n == 0 ? new Color(0x536579) : new Color(0x2c3a4b));
      g.drawLine(x, grid.y(0), x, grid.y(max));
      g.drawLine(grid.x(0), y, grid.x(max), y);
      g.setColor(MUTED);
      g.drawString(label, x - width / 2, grid.bottom() + 23);
      g.drawString(label, grid.left() - 15 - width, y + 4);
    }
  }

  static void marker(Graphics2D g, int x, int y, boolean vertex) {
    if (vertex) {
      g.setColor(PANEL);
      g.fillOval(x - 6, y - 6, 12, 12);
      g.setColor(MINT);
      g.setStroke(new BasicStroke(2.5f));
      g.draw(new Ellipse2D.Double(x - 5, y - 5, 10, 10));
    } else {
      g.setColor(AMBER);
      g.fillOval(x - 5, y - 5, 10, 10);
    }
  }
}
