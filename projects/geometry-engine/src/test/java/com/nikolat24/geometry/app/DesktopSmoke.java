package com.nikolat24.geometry.app;

import java.awt.Component;
import java.awt.Container;
import java.awt.Frame;
import java.awt.Point;
import java.awt.Robot;
import java.awt.event.InputEvent;
import java.util.Arrays;
import java.util.concurrent.FutureTask;
import java.util.function.Supplier;
import java.util.stream.Stream;
import javax.swing.*;

/** Drives the packaged application on a graphical desktop, including CI's virtual display. */
public final class DesktopSmoke {
  private DesktopSmoke() {}

  static Stream<Component> components(Component parent) {
    if (!(parent instanceof Container container)) return Stream.of(parent);
    return Stream.concat(
        Stream.of(parent),
        Arrays.stream(container.getComponents()).flatMap(DesktopSmoke::components));
  }

  static <T extends JComponent> T find(Component root, Class<T> type, String name) {
    return components(root)
        .filter(type::isInstance)
        .map(type::cast)
        .filter(
            c ->
                name.equals(c.getName())
                    || name.equals(c.getAccessibleContext().getAccessibleName()))
        .findFirst()
        .orElseThrow(() -> new AssertionError("Missing control: " + name));
  }

  private static <T> T onScreen(Supplier<T> read) throws Exception {
    FutureTask<T> task = new FutureTask<>(read::get);
    SwingUtilities.invokeAndWait(task);
    return task.get();
  }

  private static void click(Robot mouse, JFrame frame, String name, String expected)
      throws Exception {
    Point location =
        onScreen(
            () -> {
              Component target =
                  name.equals("Convex hull plot")
                      ? find(frame, HullCanvas.class, name)
                      : find(frame, JButton.class, name);
              if (!target.isShowing() || !target.isEnabled())
                throw new AssertionError("Unavailable: " + name);
              Point point = target.getLocationOnScreen();
              point.translate(target.getWidth() / 2, target.getHeight() / 2);
              return point;
            });
    mouse.mouseMove(location.x, location.y);
    mouse.mousePress(InputEvent.BUTTON1_DOWN_MASK);
    mouse.mouseRelease(InputEvent.BUTTON1_DOWN_MASK);
    mouse.waitForIdle();
    String state =
        onScreen(
            () ->
                find(frame, HullCanvas.class, "Convex hull plot")
                    .getAccessibleContext()
                    .getAccessibleDescription());
    if (!expected.equals(state)) throw new AssertionError(name + " produced " + state);
  }

  public static void main(String[] args) throws Exception {
    GeometryLabApp.main(new String[] {"--gui"});
    JFrame frame =
        onScreen(
            () ->
                Arrays.stream(Frame.getFrames())
                    .filter(Frame::isShowing)
                    .filter(f -> "Geometry Lab".equals(f.getTitle()))
                    .map(JFrame.class::cast)
                    .findFirst()
                    .orElseThrow());
    try {
      Robot mouse = new Robot();
      mouse.setAutoDelay(60);
      mouse.waitForIdle();
      click(mouse, frame, "Convex hull plot", "9 points, 6 hull vertices, area 45.00");
      click(mouse, frame, "Add point", "10 points, 6 hull vertices, area 52.50");
      click(mouse, frame, "Remove last", "9 points, 6 hull vertices, area 45.00");
      SwingUtilities.invokeAndWait(() -> frame.setSize(frame.getMinimumSize()));
      mouse.waitForIdle();
      click(mouse, frame, "Remove all points", "0 points, 0 hull vertices, area 0.00");
      click(mouse, frame, "Convex hull plot", "1 point, 1 hull vertex, area 0.00");
      click(mouse, frame, "Reset points", "8 points, 6 hull vertices, area 45.00");
      System.out.println("Desktop canvas passed.");
    } finally {
      SwingUtilities.invokeAndWait(frame::dispose);
    }
  }
}
