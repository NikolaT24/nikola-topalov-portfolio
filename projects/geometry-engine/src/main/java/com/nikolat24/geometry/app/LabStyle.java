package com.nikolat24.geometry.app;

import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.LayoutManager;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import javax.swing.BorderFactory;
import javax.swing.JButton;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JTextField;
import javax.swing.plaf.basic.BasicButtonUI;

final class LabStyle {
  static final Color BACKGROUND = new Color(0x0d1520);
  static final Color PANEL = new Color(0x152030);
  static final Color RULE = new Color(0x304155);
  static final Color INK = new Color(0xf1f6fc);
  static final Color MUTED = new Color(0xa6b8ce);
  static final Color MINT = new Color(0x63e2c1);
  static final Color AMBER = new Color(0xffbf65);

  private LabStyle() {}

  static Graphics2D drawing(Graphics source) {
    Graphics2D g = (Graphics2D) source.create();
    g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
    g.setRenderingHint(
        RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
    return g;
  }

  static Font font(int size, boolean bold) {
    return new Font(Font.SANS_SERIF, bold ? Font.BOLD : Font.PLAIN, size);
  }

  static JLabel label(String text, int size, Color color, boolean bold) {
    JLabel label = new JLabel(text);
    label.setFont(font(size, bold));
    label.setForeground(color);
    return label;
  }

  static JPanel row(LayoutManager layout) {
    JPanel panel = new JPanel(layout);
    panel.setOpaque(false);
    return panel;
  }

  static JPanel card(LayoutManager layout) {
    JPanel panel =
        new JPanel(layout) {
          @Override
          protected void paintComponent(Graphics graphics) {
            Graphics2D g = drawing(graphics);
            g.setColor(PANEL);
            g.fillRoundRect(0, 0, getWidth() - 1, getHeight() - 1, 20, 20);
            g.setColor(RULE);
            g.drawRoundRect(0, 0, getWidth() - 1, getHeight() - 1, 20, 20);
            g.dispose();
          }
        };
    panel.setOpaque(false);
    return panel;
  }

  static JTextField field(String axis) {
    JTextField field =
        new JTextField("9", 4) {
          @Override
          protected void paintComponent(Graphics graphics) {
            Graphics2D g = drawing(graphics);
            g.setColor(BACKGROUND);
            g.fillRoundRect(0, 0, getWidth() - 1, getHeight() - 1, 12, 12);
            g.setColor(isFocusOwner() ? MINT : new Color(0x51677e));
            g.drawRoundRect(0, 0, getWidth() - 1, getHeight() - 1, 12, 12);
            g.setFont(font(14, true));
            g.setColor(MUTED);
            g.drawString(axis, 13, getHeight() / 2 + 5);
            g.dispose();
            super.paintComponent(graphics);
          }
        };
    field.setOpaque(false);
    field.setBorder(BorderFactory.createEmptyBorder(9, 35, 9, 10));
    field.setCaretColor(MINT);
    field.setForeground(INK);
    field.setBackground(BACKGROUND);
    field.setFont(font(16, false));
    field.getAccessibleContext().setAccessibleName(axis + " coordinate");
    field.setToolTipText(axis + " coordinate from 0 to 10 in steps of 0.1");
    return field;
  }

  static JButton button(String text, boolean primary) {
    JButton button =
        new JButton(text) {
          @Override
          protected void paintComponent(Graphics graphics) {
            Graphics2D g = drawing(graphics);
            Color fill = primary ? MINT : new Color(0x233349);
            if (getModel().isPressed()) fill = fill.darker();
            else if (getModel().isRollover())
              fill = primary ? new Color(0x8befd6) : new Color(0x314963);
            g.setColor(isEnabled() ? fill : new Color(0x1b2939));
            g.fillRoundRect(1, 1, getWidth() - 2, getHeight() - 2, 14, 14);
            if (isFocusOwner()) {
              g.setColor(primary ? BACKGROUND : MINT);
              g.setStroke(new BasicStroke(2));
              g.drawRoundRect(4, 4, getWidth() - 9, getHeight() - 9, 10, 10);
            }
            g.dispose();
            super.paintComponent(graphics);
          }
        };
    button.setUI(
        new BasicButtonUI() {
          @Override
          protected void paintText(
              Graphics g, javax.swing.AbstractButton b, java.awt.Rectangle rect, String text) {
            g.setColor(b.isEnabled() ? b.getForeground() : new Color(0x8999af));
            g.drawString(text, rect.x, rect.y + g.getFontMetrics().getAscent());
          }
        });
    button.setContentAreaFilled(false);
    button.setRolloverEnabled(true);
    button.setFocusPainted(false);
    button.setBorder(BorderFactory.createEmptyBorder(11, 12, 11, 12));
    button.setFont(font(primary ? 15 : 13, true));
    button.setForeground(primary ? BACKGROUND : INK);
    button.setCursor(java.awt.Cursor.getPredefinedCursor(java.awt.Cursor.HAND_CURSOR));
    return button;
  }

  static BufferedImage icon(int size) {
    BufferedImage image = new BufferedImage(size, size, BufferedImage.TYPE_INT_ARGB);
    Graphics2D g = image.createGraphics();
    g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
    g.scale(size / 40.0, size / 40.0);
    int[] xs = {5, 13, 35, 28}, ys = {25, 5, 12, 35};
    g.setColor(new Color(0x204641));
    g.fillPolygon(xs, ys, 4);
    g.setColor(MINT);
    g.setStroke(new BasicStroke(2.5f));
    g.drawPolygon(xs, ys, 4);
    for (int i = 0; i < 4; i++) g.fillOval(xs[i] - 3, ys[i] - 3, 6, 6);
    g.setColor(AMBER);
    g.fillOval(17, 16, 6, 6);
    g.dispose();
    return image;
  }
}
