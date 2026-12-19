import sys
from build import *

def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

only = set(sys.argv[1:])
want = lambda n: not only or n in only
M = {}

# ================================================================ SLIDE
if want('slide'):
    # Exterior profile from the black Full Size Standard. The crown rolls
    # down into a narrow bevel above the flat serrated shoulder.
    fSide = F2([[[-9.08, SB, .11], [8.53, SB, .04], [8.53, -2.81, .09],
                 [S_FRONT,-2.784,.073], [S_FRONT,SH,.09], [8.99,SH,.14],
                 [8.67,.28,.34], [8.26,-.04,.39], [7.59,-.09,.35],
                 [1.35,-.09,.12], [1.11,-.27,.14], [BF+.24,-.27,.22],
                 [BF,-.11,.16], [BF,SH,.09], [-7.59,SH,.23],
                 [-8.08,.71,.35], [-8.55,.12,.31], [-8.96,-.83,.28]]])
    shoulder = [[SW/2,-1.52,.045],[SW/2,-.405,.026],[1.258,-.221,.024]]
    # A sampled arc keeps long specular reflections continuous around the crown.
    crown = [[1.26*math.cos(a), SH-1.26+1.26*math.sin(a)]
             for a in np.linspace(.025, PI-.025, 105)]
    # Keep the entire end face on a single continuous surface.
    chin = [[.799*math.sin(a), GUIDE_Y-.799*math.cos(a)]
            for a in np.linspace(-PI/2, PI/2, 48)]
    fCross = F2([[*chin,[.808,-1.569,.063],*shoulder,*crown,
                  *[[-x,y,r] for x,y,r in shoulder[::-1]],[-.808,-1.569,.063]]])
    fPlan = F2([[[-9.2,-SW/2,.08],[8.29,-SW/2,.035],[9.46,-1.03,.55],
                  [S_FRONT,-1.01,.09],[S_FRONT,1.01,.09],[9.46,1.03,.55],
                  [8.29,SW/2,.035],[-9.2,SW/2,.08]]])
    fEj = F2([[[BF-.04,-.45],[1.2,-.45,.5],[2.05,.32,.4],[2.05,3],[BF-.04,3]]])
    def slide(X, Y, Z):
        d = smax(fSide(X, Y), fCross(Z, Y), .026)
        d = smax(d, fPlan(X, Z), .032)
        # Curved face at the front, with a distinct lower, rounded lobe.
        nose = sstep(8.23, 9.92, X)
        # Blend the shoulder into a broader face at the nose.
        d = smax(d, np.hypot(np.maximum(Y+.01,0), Z) - 1.009 - (1-nose)*1.22,.021)
        cut = cylx(X, Y, Z, BF - .06, 8.75, 0, 0, .789)
        cut = np.minimum(cut, cylx(X, Y, Z, 8.6, S_FRONT + 1, 0, 0, .711))
        cut = np.minimum(cut, rbox(X, Y, Z, ((S_REAR + 1.25 + 8.48) / 2, SB - .6 + .675, 0), ((8.48 - S_REAR - 1.25) / 2, .675, 1.075), .05))
        cut = np.minimum(cut, cylx(X, Y, Z, 9.05, 10.05, GUIDE_Y, 0, .43))
        cut = np.minimum(cut, cylx(X, Y, Z, 9.4, S_FRONT + 1, GUIDE_Y, 0, .397))
        cut = np.minimum(cut, np.maximum(fEj(X, Y), np.abs(Z - SW / 2) - .65))
        for start, count in ((-6.114,21),(3.0,21)):
            dx = X - start
            groove = np.abs(dx - .18 * np.clip(np.round(dx / .18), 0, count-1))
            # V-shaped flutes let each side pick up a different highlight.
            g = np.maximum.reduce([groove-.054,1.35+groove*1.47-np.abs(Z),np.abs(Y+.948)-.561])
            cut = np.minimum(cut, g)
        # Flush twin cover insets and the narrow reveal around the hammer.
        cut = np.minimum(cut,rbox(X,Y,Z,(-4.11, SH+.08,0),(2.01,.332,.697),.069))
        cut = np.minimum(cut,rbox(X,Y,Z,(-8.79,.1,0),(.837,1.98,.396),.084))
        cut = np.minimum(cut, rbox(X, Y, Z, (-7.13, SH + .11, 0), (.43, .25, 1.8), .03))
        cut = np.minimum(cut, rbox(X, Y, Z, (9.35, SH + .13, 0), (.4, .25, 1.8), .03))
        cut = np.minimum(cut, cylx(X, Y, Z, S_REAR - .35, S_REAR + .35, 0, 0, .21))
        cut = np.minimum(cut, rbox(X, Y, Z, (-3.20, .112, 1.23), (1.69, .211, .129), .065))
        cut = np.minimum(cut,cylz(X,Y,Z,-7.07,-1.175,-1.63,-1.376,.143,.023))
        cut = np.minimum(cut,cylz(X,Y,Z,-7.07,-1.175,1.376,1.63,.143,.023))
        cut = np.minimum(cut, rbox(X, Y, Z, (-1.05, -1.53, -1.39), (.46, .17, .18), .05))
        return smax(d, -cut, .019)
    M.update(mesh_sdf('slide', slide, (-9.2, -2.9, -1.6), (10.5, 1.9, 1.6), .015, 351000, 'tri'))

# ================================================================ FRAME + GUARD + GRIPS
uc, ga = (GF + GBO) / 2, (GF - GBO) / 2
def grip_uvs(X, Y):
    x, y = X - M0[0], Y - M0[1]; return x * NV[0] + y * NV[1], x * DV[0] + y * DV[1]
def G(X, Y, Z):
    u, s = grip_uvs(X, Y)
    w = 1.265 + .33*sstep(.42,2.53,s) + .083*np.sin(np.clip((s-1)/10,0,1)*PI)
    # A slender front strap with a gentle flare at the heel. The back strap
    # curves into the beavertail before its long straight section.
    front = sstep(-1,1,u)
    front_curve = .253*sstep(4.23,6.43,s) - .241*sstep(9.52,10.71,s)
    back_curve = -.32*np.exp(-((s-3.1)/1.09)**2) + .061*sstep(5.1,10.1,s)
    u = u + front*front_curve + (1-front)*back_curve
    r = np.minimum(w * .72, ga)
    qx = np.abs(u - uc) - (ga - r); qz = np.abs(Z) - (w - r)
    d = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qz, 0) ** 2) + np.minimum(np.maximum(qx, qz), 0) - r
    d = smax(d, -Y - 11.86, .06)
    return smax(d, Y - TOPF, .05)

gp = [[-3.46,-2.68,.33],[-4.1,-5.05,.06],[-4.76,-5.34,.31],
      [-4.95,-5.85,.31],[-4.72,-6.35,.21],[-4.52,-6.42,.07],
      [-5.92,-11.76,.19],[-10.08,-11.76,.12],[-8.19,-5.28,.42],
      [-8.06,-4.54,.6],[-8.13,-3.91,.44],[-8.25,-3.24,.27],
      [-6.67,-3.01,.34],[-6.08,-2.67,.3]]
if want('frame') or want('grips'):
    fOut = F2([gp])
if want('frame'):
    fFront = F2([[[8.59,TOPF,.058],[8.59,-2.97,.054],[3.73,-2.97,.16],
                   [2.79,-3.31,.25],[2.48,-3.46,.23],[-3.68,-3.46],[-3.68,TOPF]]])
    fBack = F2([[[-6.12,TOPF],[-6.82,-4.78],[-7.97,-4.94,.6],[-8.14,-4.11,.42],
                  [-8.51,-3.51,.56],[-9.22,-3.12,.42],[-9.99,-3.022,.35],
                  [-10.417,-3.15,.174],[-10.505,-2.84,.186],[-10.24,-2.62,.1],
                  [-9.59,-2.47,.33],[-9.19,-2.13,.27],[-9.08,TOPF,.07]]])
    outer = [[2.74,-3.14,.31],[2.12,-3.84,.46],[2.08,-5.95,.084],[.31,-6.48,.77],
             [-.89,-6.645,.75],[-1.99,-6.56,.56],[-3.24,-6.27,.43],[-3.86,-6.57,.32],[-4.02,-3.14,.2]]
    inner = [[.635,-3.47,.75],[1.392,-3.96,.68],[1.596,-4.77,.79],[1.41,-5.58,.63],
             [.73,-6.075,.47],[-.18,-6.27,.48],[-.97,-6.36,.41],[-2.29,-6.18,.55],
             [-2.802,-5.78,.49],[-3.025,-5.12,.51],[-2.95,-4.28,.48],[-2.72,-3.71,.61],[-2.2,-3.47,.58]]
    fRing = F2([outer], [inner])
    mwc, mwh = (GB + GFI) / 2, (GFI - GB) / 2
    def frame(X, Y, Z):
        front = ext_round(fFront(X, Y), Z, FW / 2, .084)
        # The dust cover is slimmer than the body. Shape the recessed line on
        # its outer face and sweep the beavertail inward in plan view.
        front = np.maximum(front, np.abs(Z)-(FW/2-.176*sstep(2.02,2.83,X)))
        ledge = rbox(X,Y,np.abs(Z),(6.86,-2.70,1.175),(2.72,.126,.272),.105)
        front = smax(front, -ledge, .023)
        rear = ext_round(fBack(X, Y), Z, FW / 2, .22)
        rear = smax(rear, np.abs(Z)-1.25+.54*sstep(8.2,10.55,-X),.2)
        rear = smax(rear, -rbox(X,Y,Z,(-9.24,-1.83,0),(.97,.74,.447),.21),.13)
        d = smin(front, rear, .25)
        d = smin(d, G(X, Y, Z), .38)
        guard = ext_round(fRing(X, Y), Z, .584, .078)
        guard = smax(guard,np.abs(Z)-.60+.128*sstep(4.04,4.81,-Y)*sstep(1.14,1.61,X),.066)
        d = smin(d,guard,.23)
        for zs in (-1, 1):
            d = np.minimum(d, rbox(X, Y, Z, (4.24, TOPF + .2, zs * .92), (4.15, .21, .11), .05))
            d = np.minimum(d, rbox(X, Y, Z, (-6.6, TOPF + .2, zs * .92), (1.0, .21, .11), .05))
        u, s = grip_uvs(X, Y)
        qu, qs, qz = np.abs(u - mwc) - (mwh - .04), np.abs(s - (GL / 2 - 1)) - (GL / 2 + 3 - .04), np.abs(Z) - (1.08 - .04)
        mw = np.sqrt(np.maximum(qu, 0) ** 2 + np.maximum(qs, 0) ** 2 + np.maximum(qz, 0) ** 2) + np.minimum(np.maximum(np.maximum(qu, qs), qz), 0) - .04
        d = smax(d, -mw, .04)
        # Molded grid on the visible front and rear straps. Fade the cut
        # into the curved edge, leaving a plain perimeter on the frame.
        depth = np.where(u>0,s-5.79,s-5.34)
        inset = np.minimum(.633-np.abs(Z),np.minimum(depth+.13,11.78+Y))
        along = np.abs(np.remainder(Z+.094,.188)-.094)
        across = np.abs(np.remainder(depth+.095,.19)-.095)
        channel = np.minimum(along, np.maximum(across, -Y-10.84))
        depth_cut = np.clip((.06-channel)*1.09,0,.061) * sstep(0,.10,inset)
        d = d + depth_cut*sstep(1.82,1.94,np.abs(u))
        reg = np.maximum(fOut(X, Y) - .035, 1.235 - np.abs(Z))
        # Shallow scallops on either face around the magazine button.
        scallop = np.maximum(np.hypot(X+4.15,Y+5.79)-.589,1.266-np.abs(Z))
        d = smax(d,-scallop,.056)
        return smax(d, -reg, .02)
    guard_pred = lambda x, y, z: (fRing(x, y) < .05) & (y < -3.38) & (np.abs(z) < .62) & (x > -3.75)
    M.update(mesh_sdf('frame', frame, (-10.6, -12.2, -1.85), (9.6, -.45, 1.85), .023, 275000, 'tri', split=('triggerGuard', guard_pred)))

if want('grips'):
    for name, sd in (('gripL', -1), ('gripR', 1)):
        def panel(X, Y, Z, sd=sd):
            d = smax(G(X, Y, Z), 1.25 - Z * sd, .02)
            d = smax(d, fOut(X, Y), .095)
            for x, y in ((-5.67,-3.51),(-7.42,-10.24)):
                recess = np.maximum(np.hypot(X-x,Y-y)-.465, 1.42-Z*sd)
                d = smax(d, -recess, .055)
            return d
        lo, hi = (-10.5, -12.3, 1.15), (-.3, -1.34, 1.85)
        if sd < 0: lo, hi = (-10.5, -12.3, -1.85), (-.3, -1.34, -1.15)
        M.update(mesh_sdf(name, panel, lo, hi, .02, 50000, 'xy'))

# ================================================================ BARREL
if want('barrel'):
    prof = [[.5, 0, .03], [.707, 0, .045], [.707, 2.57, .12], [.68, 2.77, .13], [.68, 11.892, .02], [.662, 11.99, .017], [.61, 12.004, .014], [.591, 11.95, .015], [.456,11.95,.018], [.45, 2.05, .05], [.5, 1.95, .03]]
    fL = F2([[[BF + h, r, rr] for (r, h, rr) in prof]], res=.004)
    def barrel(X, Y, Z):
        d = fL(X, np.sqrt(Y * Y + Z * Z))
        d = smin(d, rbox(X, Y, Z, (BF + 1.3, -.72, 0), (1.1, .275, .475), .12), .15)
        return smax(d, .45 - np.sqrt(Y * Y + Z * Z) - (X < BF + 1.95) * .05, .01)
    M.update(mesh_sdf('barrel', barrel, (-1.75, -1.1, -.85), (10.6, .95, .85), .016, 68000, 'tri'))

# ================================================================ SMALL CONTROLS
def prof_part(name, pts, pivot, zc, half, er, lo, hi, h, target, extra=None, holes=()):
    f = F2([[[x + pivot[0], y + pivot[1], *rest] for (x, y, *rest) in pts]], holes=holes, res=.003, pad=.3)
    def sdf(X, Y, Z):
        d = ext_round(f(X, Y), Z - zc, half, er)
        return extra(d, X, Y, Z) if extra else d
    M.update(mesh_sdf(name, sdf, lo, hi, h, target, 'tri'))

if want('trigger'):
    tp = [[-.49,.38,.12],[.58,.42,.1],[.54,-.26,.17],[.36,-.45,.09],
          [.19,-1.12,.38],[.36,-1.84,.35],[.81,-2.39,.4],[1.32,-2.69,.17],
          [1.34,-2.84,.07],[.81,-2.75,.2],[.27,-2.39,.31],[-.21,-1.84,.34],
          [-.42,-1.2,.2],[-.62,-1.12,.08],[-.46,-.64,.22]]
    prof_part('trigger',tp,(-1.48,-3.02),0,.304,.063,(-2.21,-6,-.36),(.07,-2.38,.36),.011,21000)
if want('hammer'):
    hp = [[.48,-.55,.3],[.38,.35,.25],[.05,1.08,.14],[.28,2.18,.12],
          [-.21,2.1,.13],[-.87,2.34,.34],[-1.27,2.12,.24],[-1.28,1.82,.18],[-.86,.65,.16],[-.76,-.25,.28],[-.35,-.71,.2]]
    px, py = -8.18,-1.72
    hole = [[px-.09,py+1.86,.12],[px-.94,py+2.048,.19],[px-.662,py+.894,.12]]
    def spur(d, X, Y, Z):
        c = np.full(X.shape, 9., np.float32)
        for i in range(7):
            c = np.minimum(c, rbox(X,Y,Z,(px-.71-i*.099,py+2.3-i*.037,0),(.021,.069,.4),.01,.14))
        return smax(d, -c, .02)
    prof_part('hammer', hp, (px, py), 0, .31, .12, (-9.72, -2.62, -.4), (-7.52, .82, .4), .011, 24000, spur, holes=[hole])
if want('decockers'):
    dp = [[-.73,.404,.29],[.51,.404,.15],[2.42,.366,.13],[2.48,-.319,.14],
          [1.57,-.483,.31],[.46,-.92,.34],[-.47,-.968,.33],[-.771,-.69,.28]]
    for name, sd in (('decockerL', -1), ('decockerR', 1)):
        prof_part(name, dp, (-8.18,-1.77), sd*1.477, .161, .067,
                  (-9.11,-2.88,sd*1.46-.26),(-5.5,-1.2,sd*1.46+.26),.009,14500)
if want('slideStop'):
    sp = [[-5.33,-2.39,.085],[-5.32,-1.723,.12],[-3.52,-1.75,.12],
          [-3.36,-1.60,.115],[-1.31,-1.62,.29],[-.95,-1.97,.36],[-1.05,-2.42,.21],
          [-1.43,-2.65,.25],[-2.69,-2.66,.21],[-3.33,-3.02,.23],[-3.68,-2.95,.16],
          [-3.84,-2.61,.17],[-4.31,-2.395,.15]]
    prof_part('slideStop',sp,(0,0),-1.399,.161,.055,(-5.52,-3.18,-1.7),(-.78,-1.42,-1.18),.011,15000)
if want('takedownLever'):
    prof_part('takedownLever',[[.38,-1.69,.24],[1.45,-1.61,.13],[1.53,-2.35,.28],
                [1.39,-2.72,.24],[1.04,-2.9,.22],[.66,-2.76,.23],[.39,-2.45,.17]],
                (0,0),-1.361,.124,.042,(.2,-3.2,-1.67),(1.78,-1.43,-1.17),.01,10000)
if want('magRelease'):
    prof_part('magRelease',[[-.48,.44,.28],[.24,.44,.31],[.48,.14,.21],[.478,-.22,.25],
              [.148,-.42,.23],[-.46,-.42,.3]],(-4.15,-5.79),-1.628,.206,.074,
              (-4.81,-6.4,-1.99),(-3.5,-5.1,-1.31),.01,9000)
if want('magBase'):
    def mb(X, Y, Z):
        # The base pad follows the horizontal heel instead of the magazine tilt.
        x = X*CS + Y*SN
        y = Y*CS - X*SN
        taper = sstep(10.82,11.6,-y)
        a = x + .096*taper
        # Broad front radius, chamfered back corners and a subtle step on the rim.
        section = np.maximum(np.hypot(np.maximum(a+1.437,0), Z)-1.236,
                             np.abs(Z)-1.236)
        section = np.maximum(section, -a-4.348)
        section = np.maximum(section, np.abs(Z)-a-5.29)
        d = ext_round(section,y+11.196,.481,.061)
        seam = np.maximum(np.abs(y+10.835)-.018,-section-.022)
        return smax(d,-seam,.016)
    M.update(mesh_sdf('magBase',mb,(-2.5,-12.8,-1.5),(2.85,-9.2,1.5),.016,18000,'tri'))

out = Path(__file__).with_name('raw_' + ('_'.join(sorted(only)) if only else 'all') + '.glb')
write_glb(out, M)
print('wrote', out, sum(len(m[3]) for m in M.values()), 'tris')
