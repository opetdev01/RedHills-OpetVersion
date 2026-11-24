import cv2, numpy as np, json, sys
out={}
for i in (1,2,3):
    a=cv2.imread(f'old-masterplan-{i}.jpg',0); b=cv2.imread(f'new-masterplan-{i}.jpg',0)
    sift=cv2.SIFT_create(20000)
    ka,da=sift.detectAndCompute(a,None); kb,db=sift.detectAndCompute(b,None)
    m=cv2.FlannBasedMatcher(dict(algorithm=1,trees=5),dict(checks=64)).knnMatch(da,db,k=2)
    good=[p for p,q in m if p.distance<0.7*q.distance]
    A=np.float32([ka[g.queryIdx].pt for g in good]); B=np.float32([kb[g.trainIdx].pt for g in good])
    H,mask=cv2.findHomography(A,B,cv2.RANSAC,3.0,maxIters=20000,confidence=0.999)
    inl=mask.ravel().astype(bool)
    err=np.linalg.norm(cv2.perspectiveTransform(A[inl][None],H)[0]-B[inl],axis=1)
    S=np.diag([2,2,1.]); Hf=S@H@np.linalg.inv(S)
    out[f'masterplan-{i}']=Hf.tolist()
    print(i,'matches',len(good),'inliers',int(inl.sum()),'median px err',round(float(np.median(err)),2),'p90',round(float(np.percentile(err,90)),2))
    w=cv2.warpPerspective(cv2.imread(f'old-masterplan-{i}.jpg'),H,(b.shape[1],b.shape[0]))
    blend=cv2.addWeighted(cv2.imread(f'new-masterplan-{i}.jpg'),0.5,w,0.5,0)
    cv2.imwrite(f'blend-{i}.jpg',cv2.resize(blend,(900,900)))
json.dump(out,open('homographies.json','w'),indent=1)
