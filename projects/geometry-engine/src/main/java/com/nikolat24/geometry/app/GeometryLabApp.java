package com.nikolat24.geometry.app;

import com.nikolat24.geometry.engine.GeometryEngine;
import com.nikolat24.geometry.io.GeometryParser;
import com.nikolat24.geometry.io.GeometrySerializer;
import com.nikolat24.geometry.model.Point2D;
import com.nikolat24.geometry.model.Polygon;
import com.nikolat24.geometry.util.GeometryException;
import java.awt.GraphicsEnvironment;
import java.io.PrintStream;
import javax.swing.SwingUtilities;

public final class GeometryLabApp {
  private static final String DEMO = "0,0; 4,0; 4,3; 1,5; -1,2";
  private static final String USAGE =
      "Usage: java -jar geometry-lab-1.0.0.jar [--gui | \"0,0; 4,0; 0,3\"]";

  private GeometryLabApp() {}

  public static void main(String[] args) {
    int status = run(args, System.out, System.err);
    if (status != 0) System.exit(status);
  }

  static int run(String[] args, PrintStream out, PrintStream err) {
    if (args.length > 1) {
      err.println(USAGE);
      return 2;
    }
    if (args.length == 1 && (args[0].equals("--help") || args[0].equals("-h"))) {
      out.println(USAGE);
      out.println("Use --gui to open the interactive canvas. Omit arguments for the console demo.");
      out.println(
          "Quote the entire list. Each point is x,y and points are separated by semicolons.");
      return 0;
    }

    if (args.length == 1 && args[0].equals("--gui")) {
      if (GraphicsEnvironment.isHeadless()) {
        err.println("The canvas needs a graphical desktop. Omit --gui for the console demo.");
        return 2;
      }
      SwingUtilities.invokeLater(GeometryDesktop::open);
      return 0;
    }

    GeometryEngine engine = new GeometryEngine();
    try {
      Polygon hull = engine.hull(GeometryParser.points(args.length == 0 ? DEMO : args[0]));
      out.println("Hull: " + GeometrySerializer.polygon(hull));
      out.println(engine.summarize(hull));
      out.println("Centroid: " + hull.centroid());
      if (args.length == 0) {
        double area = engine.triangleArea(new Point2D(0, 0), new Point2D(4, 0), new Point2D(0, 3));
        out.println("Triangle area example: " + area);
      }
      return 0;
    } catch (GeometryException e) {
      err.println(e.getMessage());
      return 2;
    }
  }
}
